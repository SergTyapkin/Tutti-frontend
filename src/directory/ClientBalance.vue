<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import ActionIcon from '../shared/ActionIcon.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import DisclosurePanel from '../shared/DisclosurePanel.vue'
import BalanceFields from './BalanceFields.vue'
import MembershipCard from './MembershipCard.vue'
import DateRangePicker from '../calendar/DateRangePicker.vue'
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
const oldOpen = ref(false)
const moreOpen = ref(Boolean(props.client.invitation || props.client.membershipFocus))
const plans = ref([])
const offering = ref(false)
const plan = ref('')
const exclude = ref(false)
let saleId = newId()
const url = '/clients/' + props.client.id
const canWrite = computed(() => state.can('balances.write'))
const current = computed(() => memberships.value.filter(item => ['active', 'frozen'].includes(item.status)))
const old = computed(() => memberships.value.filter(item => !current.value.includes(item)).reverse())
const lessons = computed(() => current.value.reduce((sum, item) => sum + item.remaining_lessons, 0))

const correction = ref(null)
const corrected = ref(null)
const returning = ref(false)
const returnId = ref('')
const returnable = computed(() => memberships.value.filter(item => item.status !== 'returned').map(option))
const freezing = ref(false)
const freezeId = ref('')
const range = ref({ first_day: '', last_day: '' })
const pendingFreezes = computed(() => memberships.value.filter(item => item.status !== 'returned').flatMap(item => {
  const freeze = item.freezes.find(entry => !entry.resumed_on)
  return freeze ? [{ item, freeze }] : []
}))
const freezable = computed(() => current.value.filter(item => !item.freezes.some(freeze => !freeze.resumed_on)))
const freezeOptions = computed(() => freezable.value.map(option))
const validFreeze = computed(() => {
  const item = freezable.value.find(row => row.id === freezeId.value)
  return item && range.value.first_day >= state.today
    && range.value.first_day < item.expires_on
    && range.value.last_day > range.value.first_day
})

function option(item) {
  return { value: item.id, label: item.name, detail: 'До ' + formatDay(item.valid_until || item.expires_on) }
}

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
  const focus = props.client.membershipFocus
  if (focus) {
    oldOpen.value = old.value.some(item => item.id === focus)
    await nextTick()
    document.getElementById('membership-' + focus)?.scrollIntoView({ block: 'center' })
  }
}))

function refresh() {
  submit(async () => {
    await load()
    await state.load()
  })
}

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

function chooseFreeze() {
  freezeId.value = freezeOptions.value.length === 1 ? freezeOptions.value[0].value : ''
  range.value = { first_day: '', last_day: '' }
  freezing.value = true
}

function saveFreeze() {
  if (!validFreeze.value) return
  submit(async () => {
    await state.request(url + '/memberships/' + freezeId.value + '/freeze', {
      method: 'POST',
      body: { start_on: range.value.first_day, resume_on: range.value.last_day },
    })
    freezing.value = false
    await load()
    await state.load()
  })
}

function resume(item) {
  submit(async () => {
    await state.request(url + '/memberships/' + item.id + '/resume', { method: 'POST' })
    await load()
    await state.load()
  })
}

function chooseReturn() {
  returnId.value = returnable.value.length === 1 ? returnable.value[0].value : ''
  returning.value = true
}

function returnMembership() {
  if (!returnId.value) return
  submit(async () => {
    await state.request(url + '/memberships/' + returnId.value + '/return', { method: 'POST' })
    returning.value = false
    await load()
    await state.load()
  })
}

function moreEntries() {
  submit(async () => {
    const result = await state.request(url + '/balance?offset=' + balance.value.entries.length)
    balance.value = { ...result, entries: [...balance.value.entries, ...result.entries] }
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
  <div class="form">
    <template v-if="balance">
      <section class="form">
        <dl class="balance-overview">
          <div><dt>Свободный остаток</dt><dd>{{ formatMoney(balance.amount) }}</dd></div>
          <div v-if="balance.price != null"><dt>Цена занятия</dt><dd>{{ formatMoney(balance.price) }}</dd></div>
          <div><dt>Занятий в абонементах</dt><dd>{{ lessons }}</dd></div>
          <div>
            <dt>Пропусков осталось</dt>
            <dd>{{ balance.misses }}<template v-if="balance.granted_misses != null"> из {{ balance.granted_misses }}</template></dd>
          </div>
        </dl>
      </section>

      <section class="form">
        <header class="memberships-heading">
          <h3>Абонементы</h3>
          <button
            v-if="canWrite && !offering"
            class="link"
            :disabled="busy"
            @click="offer"
          >
            Продать абонемент
          </button>
        </header>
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
        <p v-if="!current.length" class="muted">Текущих абонементов нет.</p>
        <MembershipCard
          v-for="item in current"
          :key="item.id"
          :item="item"
          :client-id="client.id"
          :editable="canWrite"
          @changed="refresh"
        />
        <DisclosurePanel
          v-if="old.length"
          v-model="oldOpen"
          class="old-memberships"
          label="Старые"
          borderless
        >
          <MembershipCard
            v-for="item in old"
            :key="item.id"
            :item="item"
            :client-id="client.id"
            :editable="canWrite"
            archived
            @changed="refresh"
          />
        </DisclosurePanel>
      </section>
    </template>
    <p v-else-if="busy" class="muted" role="status">Загрузка баланса…</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>

    <DisclosurePanel v-if="$slots.additional || balance?.entries.length || (canWrite && balance)" v-model="moreOpen" label="Дополнительно">
      <button
        v-if="canWrite && balance"
        type="button"
        class="secondary"
        @click="state.open('topUp', { client, price: balance.price })"
      >
        Пополнить баланс вне абонемента
      </button>
      <slot name="additional" />

      <template v-if="canWrite">
        <div v-for="{ item, freeze } in pendingFreezes" :key="item.id" class="membership-state">
          <span>
            {{ item.name }}
            <small class="muted">
              {{ item.status === 'frozen' ? 'Заморожен с' : 'Заморозка с' }} {{ formatDay(freeze.started_on) }}
              <template v-if="freeze.planned_resume_on">до {{ formatDay(freeze.planned_resume_on) }}</template>
            </small>
          </span>
          <button class="link" :disabled="busy" @click="resume(item)">
            {{ freeze.started_on > state.today ? 'Отменить заморозку' : 'Разморозить' }}
          </button>
        </div>

        <Transition name="fade" mode="out-in">
          <form v-if="freezing" class="form" @submit.prevent="saveFreeze">
            <ChoiceMenu
              v-if="freezeOptions.length > 1"
              v-model="freezeId"
              label="Абонемент"
              :options="freezeOptions"
            />
            <p v-else class="muted">{{ freezeOptions[0]?.label }}</p>
            <DateRangePicker
              v-model="range"
              :today="state.today"
              :min-date="state.today"
              label="Даты заморозки"
              initial-hint="Выберите начало и дату разморозки."
              end-hint="Выберите дату разморозки."
              :disabled="busy"
            />
            <div class="actions">
              <button type="button" class="secondary" @click="freezing = false">Отмена</button>
              <button class="primary" :disabled="busy || !validFreeze">Заморозить</button>
            </div>
          </form>
          <button
            v-else-if="freezeOptions.length"
            type="button"
            class="secondary"
            :disabled="busy"
            @click="chooseFreeze"
          >
            Заморозить абонемент
          </button>
        </Transition>

        <form v-if="returning" class="form" @submit.prevent="returnMembership">
          <ChoiceMenu v-model="returnId" label="Абонемент для закрытия" :options="returnable" />
          <div class="actions">
            <button type="button" class="secondary" @click="returning = false">Отмена</button>
            <button class="danger" :disabled="busy || !returnId">Подтвердить закрытие</button>
          </div>
        </form>
        <button
          v-else-if="returnable.length"
          class="link"
          :disabled="busy"
          @click="chooseReturn"
        >
          Отметить абонемент возвращённым и закрыть
        </button>
      </template>

      <DisclosurePanel v-if="balance?.entries.length" label="История баланса">
        <ul class="results">
          <li v-for="entry in balance.entries" :key="entry.id" class="result">
            <span>
              {{ balanceLabels[entry.kind] }}{{ entry.membership ? ' · ' + entry.membership : '' }}
              <small>{{ entry.actor }} · {{ new Date(entry.created_at).toLocaleDateString('ru-RU', { timeZone: state.session.timezone }) }}</small>
            </span>
            <strong v-if="entry.amount">{{ formatMoney(entry.amount) }}</strong>
            <small v-if="entry.misses">Пропуски {{ entry.misses }}</small>
            <ActionIcon
              v-if="entry.kind === 'top_up' && canWrite"
              label="Исправить операцию"
              :disabled="busy"
              @click="correction = entry; corrected = null"
            />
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
      </DisclosurePanel>
    </DisclosurePanel>

    <slot />
  </div>
</template>

<style lang="stylus" scoped>
.balance-overview
  display grid
  grid-template-columns repeat(auto-fit, minmax(110px, 1fr))
  gap 10px 14px
  margin 0

  dt
    font-size 12px
    color var(--muted)

  dd
    margin 3px 0 0
    font-size 17px
    font-weight 750
    font-variant-numeric tabular-nums

.memberships-heading, .membership-state
  display flex
  align-items center
  justify-content space-between
  flex-wrap wrap
  gap 8px

.membership-state small
  display block

.old-memberships
  margin-block-start -16px

  > :deep(button)
    padding-top 4px
    padding-left 5px
</style>
