<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import ShareLink from '../shared/ShareLink.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'

const state = useWorkspace()
const route = useRoute()
const { submit, busy, error } = useSubmission()
const leads = ref([])
const stats = ref([])
const selected = ref(route.query.id || '')
const creating = ref(false)
const invitation = ref('')
const outcome = ref('')
const due = ref('')
const draft = reactive({ name: '', phone: '', channel: '' })
const addingSource = ref(false)
const sources = computed(() => [...new Set(leads.value.map(item => item.channel))]
  .sort((a, b) => a.localeCompare(b, 'ru'))
  .map(label => ({ value: label, label })))
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 })

async function load() {
  leads.value = await state.request('/leads')
  if (state.can('finance.manage')) stats.value = await state.request('/leads/stats')
  if (!selected.value && route.query.id) selected.value = route.query.id
}

onMounted(() => {
  if (state.scope('clients.read') === 'organization') submit(load)
})

watch(() => route.query.id, id => {
  if (typeof id === 'string') selected.value = id
})

function create() {
  submit(async () => {
    const item = await state.request('/leads', {
      method: 'POST', body: { ...draft, phone: draft.phone || null },
    })
    Object.assign(draft, { name: '', phone: '', channel: '' })
    creating.value = false
    addingSource.value = false
    selected.value = item.id
    await load()
  })
}

function action(item, name, body) {
  submit(async () => {
    const result = await state.request('/leads/' + item.id + '/' + name, { method: 'POST', body })
    if (name === 'convert') invitation.value = result.invitation
    if (name !== 'calls') await state.load()
    outcome.value = ''
    due.value = ''
    await load()
  })
}

function select(item) {
  selected.value = selected.value === item.id ? '' : item.id
  invitation.value = ''
  outcome.value = ''
  due.value = ''
}
</script>

<template>
  <section v-if="state.scope('clients.read') === 'organization'" class="page form">
    <header class="page-header">
      <h1>Лиды</h1>
      <button v-if="state.scope('clients.write') === 'organization'" class="primary" @click="creating = !creating">
        + лид
      </button>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <form v-if="creating" class="form" @submit.prevent="create">
      <label>Имя <input v-model.trim="draft.name" maxlength="120" required></label>
      <label>Телефон <input v-model.trim="draft.phone" type="tel" maxlength="32"></label>
      <div class="field">
        Откуда пришёл
        <ChoiceMenu
          v-model="draft.channel"
          label="Откуда пришёл"
          :options="sources"
          action="+ источник"
          @update:model-value="addingSource = false"
          @action="addingSource = true; draft.channel = ''"
        />
        <label v-if="addingSource">Название источника
          <input v-model.trim="draft.channel" maxlength="120" required>
        </label>
      </div>
      <button class="primary" :disabled="busy || !draft.channel">+ лид</button>
    </form>
    <details v-if="stats.length">
      <summary>Конверсия по источникам</summary>
      <ul class="results">
        <li v-for="row in stats" :key="row.channel" class="result">
          <strong>{{ row.channel }}</strong>
          <span>{{ row.leads }} лидов</span>
          <span>Запись {{ row.booked }} · {{ percent.format(row.booked / row.leads) }}</span>
          <span>Продажа {{ row.sold }} · {{ percent.format(row.sold / row.leads) }}</span>
        </li>
      </ul>
    </details>
    <p v-if="!busy && !leads.length" class="muted">Лидов пока нет.</p>
    <article v-for="item in leads" :key="item.id" class="form">
      <button
        class="result"
        type="button"
        :aria-expanded="selected === item.id"
        @click="select(item)"
      >
        <strong>{{ item.name }}</strong>
        <span>{{ item.channel }}</span>
        <span>{{ item.phone }}</span>
      </button>
      <Transition name="fade">
        <section v-if="selected === item.id" class="form">
          <a v-if="item.phone" class="link" :href="'tel:' + item.phone">Позвонить</a>
          <ul class="results">
            <li v-for="call in item.calls" :key="call.at" class="result">
              <span>{{ call.outcome }}</span><small>{{ new Date(call.at).toLocaleString('ru-RU') }} · {{ call.by }}</small>
            </li>
          </ul>
          <ShareLink v-if="invitation" :url="invitation" />
          <template v-if="state.scope('clients.write') === 'organization'">
            <form class="form" @submit.prevent="action(item, 'calls', { outcome })">
              <label>Результат звонка <input v-model.trim="outcome" maxlength="120" required></label>
              <button class="secondary" :disabled="busy">Записать звонок</button>
            </form>
            <div class="actions">
              <DeadlinePicker
                :date="due"
                mode="date"
                label="Дата обзвона"
                @save="due = $event"
              />
              <button class="secondary" :disabled="busy || !due" @click="action(item, 'tasks', { due_date: due })">
                + задача
              </button>
              <button
                v-if="!item.client_id"
                class="primary"
                :disabled="busy"
                @click="action(item, 'convert')"
              >
                + ученик
              </button>
              <button v-else-if="state.client(item.client_id)" class="link" @click="state.open('clientInfo', state.client(item.client_id))">
                Карточка ученика
              </button>
            </div>
          </template>
        </section>
      </Transition>
    </article>
  </section>
</template>
