<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Plus } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'

const state = useWorkspace()
const route = useRoute()
const { submit, error, busy } = useSubmission()
const rows = ref([])
const canEdit = state.can('positions.manage')
const rights = [
  ['clients.read', 'Просмотр клиентов'],
  ['clients.write', 'Изменение клиентов'],
  ['calendar.write', 'Записи в календаре'],
  ['tasks.manage', 'Изменение всех задач'],
  ['team.manage', 'Команда и лимиты'],
  ['balances.read', 'Просмотр балансов'],
  ['balances.write', 'Пополнения и абонементы'],
  ['prices.manage', 'Тарифы и стоимость занятий'],
  ['finance.manage', 'Финансы и расходы'],
  ['payroll.manage', 'Зарплаты и уведомления о выплатах'],
]
const clientRights = ['clients.write', 'calendar.write', 'balances.read', 'balances.write', 'prices.manage']
const scopes = [
  { value: 'own', label: 'Только свои' },
  { value: 'reports', label: 'Свои и прямых подчинённых' },
  { value: 'organization', label: 'Вся организация' },
]
const orgOnly = ['finance.manage', 'payroll.manage']

function addRow() {
  rows.value.unshift({ name: '', permissions: [], scopes: {} })
}

onMounted(() => submit(async () => {
  const positions = await state.request('/positions')
  rows.value = positions.map(item => ({ ...item, scopes: item.scopes ?? {} }))
  if (route.query.create && canEdit) addRow()
}))

function toggle(row, permission, enabled) {
  const values = new Set(row.permissions)
  if (enabled) {
    values.add(permission)
    if (clientRights.includes(permission)) values.add('clients.read')
    if (['balances.write', 'prices.manage'].includes(permission)) values.add('balances.read')
  } else {
    values.delete(permission)
    if (permission === 'clients.read') {
      for (const right of clientRights) values.delete(right)
    }
    if (permission === 'balances.read') {
      values.delete('balances.write')
      values.delete('prices.manage')
    }
  }
  row.permissions = [...values]
  row.scopes = Object.fromEntries(Object.entries(row.scopes).filter(([key]) => values.has(key)))
  row.saved = false
}

function chooseScope(row, permission, scope) {
  row.scopes[permission] = scope
  row.saved = false
}

async function restoreForm(positionId) {
  const draft = state.employeeDraft
  if (!draft) return
  if (positionId) draft.position_id = positionId
  await state.navigate('/team')
  state.open(draft.id ? 'editEmployee' : 'newEmployee', { ...draft, restored: true })
  state.employeeDraft = null
}

function save(row) {
  submit(async () => {
    const body = { name: row.name.trim(), permissions: row.permissions, scopes: row.scopes }
    if (row.id) body.version = row.version
    const saved = await state.request(row.id ? '/positions/' + row.id : '/positions', {
      method: row.id ? 'PUT' : 'POST',
      body,
    })
    if (!row.id && state.employeeDraft) {
      await restoreForm(saved.id)
      return
    }
    Object.assign(row, saved, { saved: true })
    state.session = await state.request('/session')
    await state.load()
  })
}
</script>

<template>
  <section class="page">
    <header class="page-header">
      <h1>Должности и доступы</h1>
      <button
        v-if="canEdit"
        class="primary"
        :disabled="rows.some(row => !row.id)"
        @click="addRow"
      >
        <Plus /> Новая должность
      </button>
    </header>
    <button v-if="state.employeeDraft" class="link" @click="restoreForm()">Вернуться к сотруднику</button>
    <p class="muted">Все сотрудники видят команду, занятость и задачи. Владелец сохраняет полный доступ при любой должности. Приём учеников включается в карточке сотрудника.</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div v-if="state.can('team.manage')" class="matrix">
      <table>
        <thead>
          <tr>
            <th>Должность</th>
            <th v-for="[permission, label] in rights" :key="permission">{{ label }}</th>
            <th v-if="canEdit" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id || 'new'" @input="row.saved = false">
            <td>
              <input
                v-if="canEdit"
                v-model="row.name"
                aria-label="Название должности"
                placeholder="Название"
                maxlength="120"
              >
              <strong v-else>{{ row.name }}</strong>
            </td>
            <td v-for="[permission, label] in rights" :key="permission">
              <input
                type="checkbox"
                :aria-label="row.name + ' · ' + label"
                :disabled="!canEdit"
                :checked="row.permissions.includes(permission)"
                @change="toggle(row, permission, $event.target.checked)"
              >
              <ChoiceMenu
                v-if="canEdit && row.permissions.includes(permission) && !orgOnly.includes(permission)"
                :model-value="row.scopes[permission] || 'organization'"
                compact
                :label="'Область · ' + label"
                :options="scopes"
                @update:model-value="chooseScope(row, permission, $event)"
              />
              <small v-else-if="!canEdit && row.permissions.includes(permission)">
                {{ scopes.find(item => item.value === (row.scopes[permission] || 'organization')).label }}
              </small>
            </td>
            <td v-if="canEdit">
              <button class="link" :disabled="busy || !row.name.trim() || row.saved" @click="save(row)">
                {{ row.saved ? 'Сохранено' : 'Сохранить' }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>
