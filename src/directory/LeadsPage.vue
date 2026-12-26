<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowDown, ArrowUp, ChevronDown, MessageCircle, Phone, Send } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import ShareLink from '../shared/ShareLink.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import LeadComment from './LeadComment.vue'

const state = useWorkspace()
const route = useRoute()
const { submit, busy, error } = useSubmission()
const leads = ref([])
const stats = ref([])
const selected = ref(route.query.id || '')
const creating = ref(false)
const invitation = ref('')
const notice = ref('')
const draft = reactive({ name: '', phone: '', channel: '', comment: '' })
const addingSource = ref(false)
const sources = computed(() => [...new Set(leads.value.map(item => item.channel))]
  .sort((a, b) => a.localeCompare(b, 'ru'))
  .map(label => ({ value: label, label })))
const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 })
const canEdit = computed(() => state.scope('clients.write') === 'organization')
const columns = [
  { key: 'name', label: 'Имя' },
  { key: 'phone', label: 'Телефон' },
  { key: 'channel', label: 'Источник' },
  { key: 'client_id', label: 'Статус' },
]
const order = ref({ key: 'name', direction: 1 })
const collator = new Intl.Collator('ru', { sensitivity: 'base', numeric: true })
const sorted = computed(() => {
  const { key, direction } = order.value
  const value = item => key === 'client_id' ? status(item) : item[key] ?? ''
  return [...leads.value].sort((a, b) => direction * collator.compare(value(a), value(b))
    || collator.compare(a.name, b.name))
})

function status(item) {
  return item.client_id ? 'Ученик' : 'Лид'
}

function sort(key) {
  order.value = { key, direction: order.value.key === key ? -order.value.direction : 1 }
}

function ariaSort(key) {
  if (order.value.key !== key) return 'none'
  return order.value.direction > 0 ? 'ascending' : 'descending'
}

function conversion(number, total) {
  return total ? percent.format(number / total) : '—'
}

function copyForMax(phone) {
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(phone)
      .then(() => { notice.value = 'Номер скопирован. Вставьте его в поиск MAX.' })
      .catch(() => { notice.value = 'Найдите контакт в MAX по номеру ' + phone })
    return
  }
  const input = document.createElement('textarea')
  input.value = phone
  input.style.position = 'fixed'
  input.style.opacity = '0'
  document.body.append(input)
  input.select()
  try {
    notice.value = document.execCommand('copy')
      ? 'Номер скопирован. Вставьте его в поиск MAX.'
      : 'Найдите контакт в MAX по номеру ' + phone
  } catch {
    notice.value = 'Найдите контакт в MAX по номеру ' + phone
  } finally {
    input.remove()
  }
}

async function load() {
  leads.value = await state.request('/leads')
  if (state.can('finance.manage')) stats.value = await state.request('/leads/stats')
  if (!selected.value && route.query.id) selected.value = route.query.id
}

onMounted(() => {
  if (state.scope('clients.read') === 'organization') submit(load)
})

watch(() => route.query.id, id => {
  if (typeof id === 'string') {
    selected.value = id
    invitation.value = ''
    notice.value = ''
  }
})

function create() {
  submit(async () => {
    const item = await state.request('/leads', {
      method: 'POST', body: { ...draft, phone: draft.phone || null },
    })
    Object.assign(draft, { name: '', phone: '', channel: '', comment: '' })
    creating.value = false
    addingSource.value = false
    selected.value = item.id
    await load()
  })
}

function action(item, name, body) {
  submit(async () => {
    const result = await state.request('/leads/' + item.id + '/' + name, { method: 'POST', body })
    if (name === 'convert' && selected.value === item.id) invitation.value = result.invitation
    if (name === 'tasks' && selected.value === item.id) notice.value = 'Задача на обзвон добавлена.'
    await state.load()
    await load()
  })
}

function select(item) {
  selected.value = selected.value === item.id ? '' : item.id
  invitation.value = ''
  notice.value = ''
}
</script>

<template>
  <section v-if="state.scope('clients.read') === 'organization'" class="page form">
    <header class="page-header">
      <h1>Лиды</h1>
      <button v-if="canEdit" class="primary" @click="creating = !creating">
        + лид
      </button>
    </header>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <form v-if="creating" class="form" @submit.prevent="create">
      <label>Имя <input v-model.trim="draft.name" maxlength="120" required></label>
      <label>Телефон <input v-model.trim="draft.phone" type="tel" maxlength="32"></label>
      <label>Комментарий <textarea v-model="draft.comment" maxlength="4000" rows="3" /></label>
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
          <span>Лид → ученик · {{ row.students }} из {{ row.leads }} · {{ conversion(row.students, row.leads) }}</span>
          <span>Лид → запись на пробное · {{ row.trial_booked }} из {{ row.leads }} · {{ conversion(row.trial_booked, row.leads) }}</span>
          <span>Запись на пробное → продажа · {{ row.trial_sold }} из {{ row.trial_booked }} · {{ conversion(row.trial_sold, row.trial_booked) }}</span>
        </li>
      </ul>
    </details>
    <p v-if="!busy && !leads.length" class="muted">Лидов пока нет.</p>
    <div
      v-if="sorted.length"
      class="leads-table"
      role="table"
      aria-label="Лиды"
    >
      <div class="lead-grid lead-grid-head" role="row">
        <div
          v-for="column in columns"
          :key="column.key"
          role="columnheader"
          :aria-sort="ariaSort(column.key)"
        >
          <button type="button" class="link" @click="sort(column.key)">
            {{ column.label }}
            <ArrowDown v-if="ariaSort(column.key) === 'descending'" :size="13" />
            <ArrowUp v-else-if="ariaSort(column.key) === 'ascending'" :size="13" />
          </button>
        </div>
      </div>
      <div
        v-for="item in sorted"
        :key="item.id"
        class="lead-record"
        role="rowgroup"
      >
        <div class="lead-grid lead-grid-body" role="row" @click="select(item)">
          <div role="cell">
            <button
              type="button"
              class="lead-name"
              :aria-expanded="selected === item.id"
              @click.stop="select(item)"
            >
              {{ item.name }} <ChevronDown :size="14" />
            </button>
          </div>
          <span role="cell">{{ item.phone || '—' }}</span>
          <span role="cell">{{ item.channel }}</span>
          <span role="cell">{{ status(item) }}</span>
        </div>
        <Transition name="fade">
          <div v-if="selected === item.id" role="row">
            <section class="lead-details form" role="cell" aria-colspan="4">
              <div v-if="item.phone" class="lead-actions">
                <a class="secondary" :href="'tel:' + item.phone"><Phone :size="16" /> Позвонить</a>
                <a
                  class="secondary"
                  :href="'https://t.me/' + item.phone"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Send :size="16" /> Telegram
                </a>
                <a
                  class="secondary"
                  href="https://web.max.ru/"
                  target="_blank"
                  rel="noopener noreferrer"
                  @click="copyForMax(item.phone)"
                >
                  <MessageCircle :size="16" /> MAX
                </a>
              </div>
              <LeadComment
                :lead-id="item.id"
                :comment="item.comment"
                :editable="canEdit"
                @saved="item.comment = $event"
              />
              <div v-if="canEdit" class="lead-actions">
                <DeadlinePicker
                  mode="date"
                  label="+ задача на обзвон"
                  :min-date="state.today"
                  :disabled="busy"
                  @save="day => action(item, 'tasks', { due_date: day })"
                />
                <button
                  v-if="!item.client_id"
                  class="primary"
                  :disabled="busy"
                  @click="action(item, 'convert')"
                >
                  Перевести в ученики
                </button>
                <button v-else-if="state.client(item.client_id)" class="link" @click="state.open('clientInfo', state.client(item.client_id))">
                  Карточка ученика
                </button>
              </div>
              <p v-if="notice" class="muted" role="status">{{ notice }}</p>
              <ShareLink v-if="invitation" :url="invitation" />
            </section>
          </div>
        </Transition>
      </div>
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.leads-table
  --lead-columns minmax(0, 1.4fr) minmax(0, 1fr) minmax(0, 1fr) minmax(58px, .7fr)
  display grid

.lead-grid
  display grid
  grid-template-columns var(--lead-columns)
  gap 8px
  align-items center
  padding 8px 4px
  overflow-wrap anywhere

.lead-grid-head
  border-bottom 1px solid var(--line)

.lead-record
  border-bottom 1px solid var(--line)

.lead-grid-body
  cursor pointer

  &:hover
    background var(--neutral-tint)

.lead-name
  display inline-flex
  text-align left
  align-items center
  gap 4px
  font-weight 700

  svg
    flex none

  &[aria-expanded='true'] svg
    rotate 180deg

.lead-details
  padding 12px
  margin 0 0 10px
  border 1px solid var(--line)
  border-radius 12px
  background var(--neutral-tint)

.lead-actions
  display flex
  align-items center
  flex-wrap wrap
  gap 8px

  a
    display inline-flex
    align-items center
    gap 6px

@media (max-width: 520px)
  .lead-grid
    font-size 12px
    gap 5px
</style>
