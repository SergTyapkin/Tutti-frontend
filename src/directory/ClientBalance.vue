<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { nextTick, onMounted, ref } from 'vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import BalanceFields from './BalanceFields.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import { newId } from '../shared/id.js'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { balanceLabels, formatMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'

const props = defineProps({ client: { type: Object, required: true } })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const balance = ref(null)
const memberships = ref([])
const plans = ref([])
const offering = ref(false)
const plan = ref('')
const exclude = ref(false)
let saleId = newId()
const url = '/clients/' + props.client.id
const statuses = { active: 'Активен', frozen: 'Заморожен', expired: 'Истёк', returned: 'Возвращён и закрыт' }
const returning = ref(null)
const correction = ref(null)
const corrected = ref(null)
const freezing = ref(null)
const resumeOn = ref('')
const editingMembership = ref(null)

async function load() {
  const [account, subscriptions] = await Promise.all([
    state.request(url + '/balance'),
    state.request(url + '/memberships'),
  ])
  balance.value = account
  memberships.value = subscriptions
}

onMounted(() => submit(async () => {
  await load()
  if (props.client.membershipFocus) {
    await nextTick()
    document.getElementById('membership-' + props.client.membershipFocus)?.scrollIntoView({ block: 'center' })
  }
}))

function offer() {
  submit(async () => {
    const available = await state.request('/membership-plans')
    plans.value = available.map(item => ({
      value: item.id,
      label: item.name,
      detail: formatMoney(item.amount) + ' · ' + item.days + ' дн.',
    }))
    offering.value = true
  })
}

function moreEntries() {
  submit(async () => {
    const result = await state.request(url + '/balance?offset=' + balance.value.entries.length)
    balance.value = { ...result, entries: [...balance.value.entries, ...result.entries] }
  })
}

function sell() {
  if (!plan.value) return
  submit(async () => {
    await state.request(url + '/memberships', {
      method: 'POST',
      body: { plan_id: plan.value, request_id: saleId, excluded_from_income: exclude.value },
    })
    offering.value = false
    saleId = newId()
    plan.value = ''
    exclude.value = false
    await load()
  })
}

function freeze(item) {
  if (item.status === 'active' && freezing.value !== item.id) {
    freezing.value = item.id
    resumeOn.value = ''
    return
  }
  submit(async () => {
    await state.request(url + '/memberships/' + item.id + '/' + (item.status === 'frozen' ? 'resume' : 'freeze'), {
      method: 'POST',
      ...(item.status === 'active' ? { body: { resume_on: resumeOn.value } } : {}),
    })
    freezing.value = null
    await load()
    await state.load()
  })
}

function saveMembership() {
  submit(async () => {
    const { id, name, expires_on } = editingMembership.value
    await state.request(url + '/memberships/' + id, { method: 'PUT', body: { name, expires_on } })
    editingMembership.value = null
    await load()
  })
}

function returnMembership(item) {
  submit(async () => {
    await state.request(url + '/memberships/' + item.id + '/return', { method: 'POST' })
    returning.value = null
    await load()
  })
}

function saveCorrection() {
  if (!corrected.value) return
  submit(async () => {
    const body = { ...corrected.value, version: correction.value.version }
    delete body.request_id
    await state.request(url + '/top-ups/' + correction.value.id, { method: 'PUT', body })
    correction.value = null
    await load()
  })
}
</script>

<template>
  <section class="form">
    <h3>Баланс</h3>
    <template v-if="balance">
      <dl class="card-fields">
        <dt>Свободный остаток</dt><dd>{{ formatMoney(balance.amount) }}</dd>
        <dt>Пропуски</dt><dd>{{ balance.misses }}</dd>
        <template v-if="balance.price > 0">
          <dt>Уроков на свободном балансе</dt>
          <dd>{{ Math.max(0, Math.floor(balance.amount / balance.price)) }}</dd>
        </template>
      </dl>
      <div v-if="state.can('balances.write')" class="actions">
        <button class="secondary" @click="state.open('topUp', { client, price: balance.price })">Пополнить</button>
        <button class="secondary" :disabled="busy" @click="offer">Продать абонемент</button>
      </div>
      <Transition name="fade">
        <div v-if="offering" class="form">
          <ChoiceMenu v-model="plan" label="Абонемент" :options="plans" />
          <label class="inline"><input v-model="exclude" type="checkbox"> Не учитывать в доходах</label>
          <div class="actions">
            <button type="button" class="secondary" @click="offering = false">Отмена</button>
            <button
              type="button"
              class="primary"
              :disabled="busy || !plan"
              @click="sell"
            >
              Продать
            </button>
          </div>
        </div>
      </Transition>
      <template v-if="memberships.length">
        <h3>Абонементы</h3>
        <article
          v-for="item in memberships"
          :id="'membership-' + item.id"
          :key="item.id"
          class="form membership-card"
        >
          <strong>{{ item.name }} · {{ statuses[item.status] }}</strong>
          <form v-if="editingMembership?.id === item.id" class="form" @submit.prevent="saveMembership">
            <label>Название <input v-model.trim="editingMembership.name" maxlength="120" required></label>
            <DeadlinePicker :date="editingMembership.expires_on" mode="date" @save="editingMembership.expires_on = $event" />
            <div class="actions">
              <button type="button" class="secondary" @click="editingMembership = null">Отмена</button>
              <button class="primary" :disabled="busy || editingMembership.expires_on <= item.starts_on">Сохранить</button>
            </div>
          </form>
          <ActionIcon v-else-if="state.can('balances.write')" label="Изменить абонемент" @click="editingMembership = { ...item }" />
          <p>До {{ formatDay(item.expires_on, { dateStyle: 'medium' }) }}, остаток {{ formatMoney(item.amount) }} · пропуски {{ item.misses }}</p>
          <small v-for="freezeItem in item.freezes" :key="freezeItem.started_on" class="muted">
            Заморозка с {{ formatDay(freezeItem.started_on) }}
            {{ freezeItem.resumed_on ? 'до ' + formatDay(freezeItem.resumed_on) : '' }}
          </small>
          <button
            v-if="state.can('balances.write') && ['active', 'frozen'].includes(item.status) && freezing !== item.id"
            class="link"
            :disabled="busy"
            @click="freeze(item)"
          >
            {{ item.status === 'frozen' ? 'Возобновить' : 'Заморозить' }}
          </button>
          <div v-if="freezing === item.id" class="form">
            <span>Дата разморозки</span>
            <DeadlinePicker :date="resumeOn" mode="date" @save="resumeOn = $event" />
            <div class="actions">
              <button class="secondary" @click="freezing = null">Отмена</button>
              <button class="primary" :disabled="busy || resumeOn <= state.today" @click="freeze(item)">Подтвердить заморозку</button>
            </div>
          </div>
          <div v-if="state.can('balances.write') && item.status !== 'returned'" class="actions">
            <template v-if="returning === item.id">
              <button class="secondary" :disabled="busy" @click="returning = null">Отмена</button>
              <button class="danger" :disabled="busy" @click="returnMembership(item)">Подтвердить закрытие</button>
            </template>
            <button
              v-else
              class="link"
              :disabled="busy"
              @click="returning = item.id"
            >
              Отметить возвращённым и закрыть
            </button>
          </div>
        </article>
      </template>
      <details v-if="balance.entries.length">
        <summary>История баланса</summary>
        <ul class="results">
          <li v-for="entry in balance.entries" :key="entry.id" class="result">
            <span>
              {{ balanceLabels[entry.kind] }}{{ entry.membership ? ' · ' + entry.membership : '' }}
              <small>{{ entry.actor }} · {{ new Date(entry.created_at).toLocaleDateString('ru-RU', { timeZone: state.session.timezone }) }}</small>
            </span>
            <strong v-if="entry.amount">{{ formatMoney(entry.amount) }}</strong>
            <small v-if="entry.misses">Пропуски {{ entry.misses }}</small>
            <button
              v-if="entry.kind === 'top_up' && state.can('balances.write')"
              type="button"
              class="link"
              :disabled="busy"
              @click="correction = entry; corrected = null"
            >
              Исправить
            </button>
          </li>
        </ul>
        <form v-if="correction" class="form" @submit.prevent="saveCorrection">
          <h4>Исправление операции</h4>
          <BalanceFields :key="correction.id" v-model="corrected" :initial="correction" />
          <div class="actions">
            <button type="button" class="secondary" @click="correction = null">Отмена</button>
            <button class="primary" :disabled="busy || !corrected">Сохранить</button>
          </div>
        </form>
        <button
          v-if="balance.more"
          class="link"
          :disabled="busy"
          @click="moreEntries"
        >
          Показать ещё
        </button>
      </details>
    </template>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </section>
</template>

<style lang="stylus" scoped>
.membership-card
  gap 5px
  padding 10px 0
  border-bottom 1px solid var(--line)
</style>
