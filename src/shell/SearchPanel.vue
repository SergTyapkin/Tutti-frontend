<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronRight, CalendarDays, Pencil } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { errorText } from '../shared/api.js'
import { formatDay, shortTime } from '../shared/time.js'
import ClientBalance from '../directory/ClientBalance.vue'
import ClientSeriesPauses from '../directory/ClientSeriesPauses.vue'
import ShareLink from '../shared/ShareLink.vue'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const client = state.modal.type === 'clientInfo' ? state.modal.data : null
const invitation = ref(client?.invitation || '')
const invitationRequest = useSubmission()
const text = ref('')
const error = ref('')
const bookings = ref([])
const pending = ref(false)

function issueInvitation() {
  invitationRequest.submit(async () => {
    const result = await state.request('/clients/' + client.id + '/invite', { method: 'POST' })
    invitation.value = result.invitation
  })
}

const results = computed(() => {
  const commands = [
    { name: 'Календарь', action: () => state.navigate('/') },
    { name: 'Мой аккаунт', action: () => state.navigate('/account') },
    { name: 'Настройки', action: () => state.navigate('/settings') },
    { name: 'Команда', action: () => state.navigate('/team') },
    { name: 'Добавить задачу', action: () => state.open('task') },
  ]
  if (state.can('clients.read')) commands.push({ name: 'Клиенты', action: () => state.navigate('/clients') })
  if (state.can('clients.write')) commands.push({ name: 'Создать клиента', action: () => state.open('client') })
  if (state.can('calendar.write')) commands.push({ name: 'Новая запись', action: () => state.open('booking') })
  if (state.can('finance.manage')) commands.push({ name: 'Финансы', action: () => state.navigate('/finance') })
  if (state.can('payroll.manage')) commands.push({ name: 'Зарплаты', action: () => state.navigate('/payroll') })
  if (state.can('team.manage')) {
    commands.push(
      { name: 'Должности и доступы', action: () => state.navigate('/positions') },
      { name: 'Лимиты занятий', action: () => state.open('capacity') },
      { name: 'Добавить сотрудника', action: () => state.open('newEmployee') },
    )
  }

  const query = text.value.trim().toLowerCase()
  if (!query) return commands
  const entities = [
    ...state.employees.map(person => ({
      name: person.name, detail: person.position, action: () => state.open('employee', person),
    })),
    ...state.clients.map(person => ({
      name: person.name, detail: 'Клиент', keywords: [person.phone, person.keywords, person.comment].filter(Boolean).join(' '), action: () => state.open('clientInfo', person),
    })),
    ...state.tasks.map(task => ({
      name: task.title, detail: 'Задача', keywords: task.description, action: () => state.open('task', task),
    })),
  ]
  return [...commands, ...entities].filter(item =>
    [item.name, item.detail, item.keywords].join(' ').toLowerCase().includes(query),
  ).slice(0, 40)
})

watch(text, (value, _, onCleanup) => {
  error.value = ''
  bookings.value = []
  if (!state.can('clients.read') || (!client && !value.trim())) {
    pending.value = false
    return
  }
  const controller = new AbortController()
  pending.value = true
  const timer = setTimeout(async () => {
    try {
      const params = new URLSearchParams(client ? { client_id: client.id } : { q: value.trim() })
      bookings.value = await state.request('/appointments?' + params, { signal: controller.signal })
    } catch (reason) {
      if (!controller.signal.aborted) error.value = errorText(reason)
    } finally {
      if (!controller.signal.aborted) pending.value = false
    }
  }, client ? 0 : 200)

  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
}, { immediate: true })

async function showBooking(result) {
  await state.navigate('/')
  await state.load(result.day)
  const booking = state.calendar?.appointments.find(item => item.id === result.id)
  if (booking && state.can('calendar.write')) state.open('booking', booking)
}
</script>

<template>
  <div class="form">
    <template v-if="client">
      <dl class="card-fields">
        <dt>Имя и фамилия</dt><dd>{{ client.name }}</dd>
        <dt>Телефон</dt><dd>{{ client.phone || 'Не указан' }}</dd>
        <template v-if="client.keywords"><dt>Ключевые слова</dt><dd>{{ client.keywords }}</dd></template>
        <template v-if="state.can('team.manage') && client.comment">
          <dt>Комментарий для администраторов</dt><dd class="client-comment">{{ client.comment }}</dd>
        </template>
      </dl>
      <section v-if="!client.active && state.can('clients.write')" class="form">
        <h3>Кабинет клиента</h3>
        <ShareLink v-if="invitation" :key="invitation" :url="invitation" />
        <button class="secondary" :disabled="invitationRequest.busy.value" @click="issueInvitation">
          {{ invitation ? 'Заменить ссылку' : 'Выпустить ссылку приглашения' }}
        </button>
        <p v-if="invitationRequest.error.value" class="alert" role="alert">{{ invitationRequest.error.value }}</p>
      </section>
      <ClientBalance v-if="state.can('balances.read')" :client="client" />
      <ClientSeriesPauses v-if="state.can('calendar.write')" :client-id="client.id" />
      <button v-if="state.can('clients.write')" class="secondary" @click="state.open('editClient', client)">
        <Pencil /> Изменить клиента
      </button>
      <button v-if="state.can('calendar.write')" class="primary" @click="state.open('booking', { client_ids: [client.id] })">
        <CalendarDays /> Записать на занятие
      </button>
      <h3>Занятия</h3>
    </template>
    <input
      v-else
      v-model="text"
      autofocus
      type="search"
      aria-label="Поиск по Tutti"
      placeholder="Клиент, педагог, задача или раздел"
      maxlength="120"
    >
    <div class="results">
      <template v-if="!client">
        <button
          v-for="(item, index) in results"
          :key="index"
          class="result"
          @click="item.action"
        >
          {{ item.name }} <small>{{ item.detail }}</small><ChevronRight :size="16" />
        </button>
      </template>
      <button
        v-for="item in bookings"
        :key="item.id"
        class="result"
        @click="showBooking(item)"
      >
        <span>{{ item.subject }}<small>{{ state.employee(item.employee_id)?.name }}</small></span>
        <small>{{ formatDay(item.day) }}, {{ shortTime(item.start) }}</small><ChevronRight :size="16" />
      </button>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <p v-else-if="pending" class="muted">Загрузка…</p>
      <p v-else-if="!bookings.length && (client || !results.length)" class="muted">
        {{ client ? 'У клиента пока нет записей' : 'Ничего не найдено' }}
      </p>
    </div>
  </div>
</template>
