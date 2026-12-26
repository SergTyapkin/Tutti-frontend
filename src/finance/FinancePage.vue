<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import BalanceFields from '../directory/BalanceFields.vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { balanceLabels, formatMoney, moneyInput, parseMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'
import { newId } from '../shared/id.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const allowed = state.can('finance.manage')
const month = ref(state.today.slice(0, 7))
const tab = ref('overview')
const months = ref([])
const expenses = ref([])
const payrollTotal = ref(0)
const entries = ref([])
const expenseHistory = ref([])
const membershipHistory = ref([])
const more = ref(false)
const plans = ref([])
const expense = ref(null)
const deleting = ref(null)
const showPlan = ref(false)
const plan = reactive({ name: '', days: '', money: null })
const planSource = ref(null)
const expenseActions = { create: 'Добавление', update: 'Изменение', delete: 'Удаление', rollover: 'Перенос' }
const date = computed(() => month.value + '-01')
const total = computed(() => months.value.at(-1))
const max = computed(() => Math.max(1, ...months.value.flatMap(item => [item.income, item.expenses])))
function conversion(sales) {
  if (!sales?.trial_attended) return '—'
  return new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 })
    .format(sales.trial_converted / sales.trial_attended)
}
const planValid = computed(() => plan.name.trim() && plan.money?.amount
  && Number.isInteger(Number(plan.days)) && Number(plan.days) >= 1 && Number(plan.days) <= 3660)

async function loadOverview() {
  await state.request('/finance/prepare', { method: 'POST', body: { month: date.value } })
  const result = await state.request('/finance?month=' + date.value)
  months.value = result.months
  expenses.value = result.expenses
  payrollTotal.value = result.payroll_total
}

async function loadHistory(append = false) {
  if (!append) await state.request('/finance/prepare', { method: 'POST', body: { month: date.value } })
  const result = await state.request('/finance/history?month=' + date.value + '&offset='
    + (append ? entries.value.length : 0))
  entries.value = append ? [...entries.value, ...result.entries] : result.entries
  expenseHistory.value = result.expenses || []
  membershipHistory.value = result.memberships || []
  more.value = result.more
}

async function loadPlans() {
  plans.value = await state.request('/membership-plans')
}

function choose(value) {
  tab.value = value
  if (value === 'history') submit(() => loadHistory())
  if (value === 'plans') submit(loadPlans)
  if (value === 'overview') submit(loadOverview)
}

onMounted(() => {
  if (allowed) submit(loadOverview)
})

function changeMonth(event) {
  if (!event.target.value) return
  month.value = event.target.value
  expense.value = null
  deleting.value = null
  choose(tab.value)
}

function edit(item) {
  expense.value = item
    ? { ...item, amountText: moneyInput(item.amount) }
    : { title: '', amountText: '', paid: true, recurring: false, requestId: newId() }
}

function saveExpense() {
  const { id, title, amountText, recurring, paid, version, requestId } = expense.value
  const amount = parseMoney(amountText)
  if (!amount || !title.trim()) return
  submit(async () => {
    await state.request('/finance/expenses' + (id ? '/' + id : ''), {
      method: id ? 'PUT' : 'POST',
      body: { month: date.value, title, amount, recurring, paid, ...(id ? { version } : { request_id: requestId }) },
    })
    expense.value = null
    await loadOverview()
  })
}

function removeExpense(item) {
  submit(async () => {
    await state.request('/finance/expenses/' + item.id + '?version=' + item.version, { method: 'DELETE' })
    deleting.value = null
    await loadOverview()
  })
}

function openPlan(item = null) {
  planSource.value = item
  Object.assign(plan, { name: item?.name ?? '', days: item?.days ?? '', money: null })
  showPlan.value = true
}

function savePlan() {
  if (!planValid.value) return
  submit(async () => {
    const { amount, quantity, price, misses } = plan.money
    const id = planSource.value?.id
    await state.request(id ? '/membership-plans/' + id : '/membership-plans', {
      method: id ? 'PUT' : 'POST',
      body: { name: plan.name, days: Number(plan.days), amount, quantity, price, misses },
    })
    showPlan.value = false
    Object.assign(plan, { name: '', days: '', money: null })
    await loadPlans()
  })
}

function archivePlan(item) {
  submit(async () => {
    await state.request('/membership-plans/' + item.id, { method: 'DELETE' })
    await loadPlans()
  })
}

function timestamp(value) {
  return new Date(value).toLocaleString('ru-RU', {
    timeZone: state.session.timezone, dateStyle: 'short', timeStyle: 'short',
  })
}
</script>

<template>
  <section class="page finance-page">
    <header class="page-header"><h1>Финансы</h1></header>
    <p v-if="!allowed" class="muted">У вас нет доступа к финансам.</p>
    <div v-else class="form">
      <div class="tabs">
        <button :class="{ chosen: tab === 'overview' }" :disabled="busy" @click="choose('overview')">Доходы и расходы</button>
        <button :class="{ chosen: tab === 'history' }" :disabled="busy" @click="choose('history')">История операций</button>
        <button :class="{ chosen: tab === 'plans' }" :disabled="busy" @click="choose('plans')">Абонементы</button>
      </div>
      <label v-if="tab !== 'plans'" class="finance-month">Месяц
        <input
          type="month"
          :value="month"
          :disabled="busy"
          @change="changeMonth"
        >
      </label>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <template v-if="tab === 'overview' && total">
        <dl class="finance-totals">
          <div><dt>Доходы</dt><dd>{{ formatMoney(total.income) }}</dd></div>
          <div><dt>Расходы</dt><dd>{{ formatMoney(total.expenses) }}</dd></div>
          <div><dt>Разница</dt><dd>{{ formatMoney(total.income - total.expenses) }}</dd></div>
        </dl>
        <div class="finance-trend">
          <div v-for="item in months" :key="item.month" class="finance-trend-row">
            <span>{{ formatDay(item.month, { month: 'short' }) }}</span>
            <div class="finance-bars" aria-hidden="true">
              <span :style="{ width: item.income / max * 100 + '%' }" />
              <span :style="{ width: item.expenses / max * 100 + '%' }" />
            </div>
            <small>{{ formatMoney(item.income) }} / {{ formatMoney(item.expenses) }}</small>
          </div>
        </div>
        <div class="finance-heading">
          <h2>Пробные занятия и продажи</h2>
        </div>
        <div class="sales-table">
          <table>
            <thead>
              <tr><th>Месяц</th><th>Записаны</th><th>Пришли</th><th>Оплатили после</th><th>Конверсия</th><th>Первые продажи</th><th>Повторные</th></tr>
            </thead>
            <tbody>
              <tr v-for="item in months" :key="item.month">
                <th scope="row">{{ formatDay(item.month, { month: 'long', year: 'numeric' }) }}</th>
                <td>{{ item.sales?.trial_booked ?? 0 }}</td>
                <td>{{ item.sales?.trial_attended ?? 0 }}</td>
                <td>{{ item.sales?.trial_converted ?? 0 }}</td>
                <td>{{ conversion(item.sales) }}</td>
                <td>{{ item.sales?.first_sales ?? 0 }}</td>
                <td>{{ item.sales?.repeat_sales ?? 0 }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="finance-heading">
          <h2>Расходы</h2>
          <button class="secondary" :disabled="busy" @click="edit(null)">Добавить расход</button>
        </div>
        <p v-if="total.planned" class="muted">Запланировано {{ formatMoney(total.planned) }}</p>
        <form v-if="expense" class="form finance-editor" @submit.prevent="saveExpense">
          <label>Название<input v-model="expense.title" required maxlength="120"></label>
          <label>Сумма, ₽<input v-model="expense.amountText" inputmode="decimal" required></label>
          <label class="inline"><input v-model="expense.recurring" type="checkbox"> Регулярный</label>
          <label class="inline"><input v-model="expense.paid" type="checkbox"> Учтён в расходах</label>
          <div class="actions">
            <button type="button" class="secondary" @click="expense = null">Отмена</button>
            <button class="primary" :disabled="busy || !parseMoney(expense.amountText)">Сохранить</button>
          </div>
        </form>
        <ul class="results">
          <li v-for="item in expenses" :key="item.id" class="result finance-item">
            <span>
              {{ item.title }}<small>{{ item.source === 'payroll' ? 'Выплата зарплаты' : item.recurring ? 'Регулярный' : 'Разовый' }} · {{ item.paid ? 'Учтён' : 'Запланирован' }}</small>
            </span>
            <strong>{{ formatMoney(item.amount) }}</strong>
            <template v-if="deleting === item.id">
              <button class="link" @click="deleting = null">Отмена</button>
              <button class="link" :disabled="busy" @click="removeExpense(item)">Да, удалить</button>
            </template>
            <template v-else-if="item.source !== 'payroll'">
              <button class="link" :disabled="busy" @click="edit(item)">Изменить</button>
              <button class="link" :disabled="busy" @click="deleting = item.id">Удалить</button>
            </template>
          </li>
        </ul>
        <p v-if="payrollTotal && !state.can('payroll.manage')" class="muted">Выплаты зарплат · {{ formatMoney(payrollTotal) }}</p>
        <p v-if="!expenses.length && !payrollTotal && !busy" class="muted">Расходов за месяц нет.</p>
      </template>
      <template v-else-if="tab === 'history'">
        <ul class="results">
          <li v-for="item in entries" :key="item.id" class="result finance-item">
            <span>
              {{ item.client }} · {{ item.membership || balanceLabels[item.kind] }}
              <small>{{ item.actor }} · {{ timestamp(item.created_at) }}</small>
              <small v-if="item.membership">{{ balanceLabels[item.kind] }}</small>
              <small v-if="item.excluded_from_income">Исключено из доходов</small>
            </span>
            <strong v-if="item.amount">{{ formatMoney(item.amount) }}</strong>
            <small v-if="item.misses">Пропуски {{ item.misses }}</small>
          </li>
        </ul>
        <button
          v-if="more"
          class="secondary"
          :disabled="busy"
          @click="submit(() => loadHistory(true))"
        >
          Показать ещё
        </button>
        <details v-if="expenseHistory.length">
          <summary>Изменения расходов</summary>
          <ul class="results">
            <li v-for="item in expenseHistory" :key="item.id" class="result">
              <span>
                {{ item.title }} · {{ expenseActions[item.action] }}
                <small>{{ item.actor }} · {{ timestamp(item.created_at) }}</small>
              </span>
              <strong>{{ formatMoney(item.amount) }}</strong>
            </li>
          </ul>
        </details>
        <details v-if="membershipHistory.length">
          <summary>Остатки проданных абонементов</summary>
          <ul class="results">
            <li v-for="item in membershipHistory" :key="item.id" class="result">
              <span>
                {{ item.client }} · {{ item.name }}
                <small>До {{ formatDay(item.expires_on) }} · пропуски {{ item.misses }}</small>
                <small v-if="item.returned_on">Возвращён и закрыт · {{ formatDay(item.returned_on) }}</small>
              </span>
              <strong>{{ formatMoney(item.amount) }}</strong>
            </li>
          </ul>
        </details>
        <p v-if="!entries.length && !expenseHistory.length && !membershipHistory.length && !busy" class="muted">
          Операций за месяц нет.
        </p>
      </template>
      <template v-else-if="tab === 'plans'">
        <div class="finance-heading">
          <h2>Шаблоны абонементов</h2>
          <button class="secondary" :disabled="busy" @click="openPlan()">Новый абонемент</button>
        </div>
        <form v-if="showPlan" class="form finance-editor" @submit.prevent="savePlan">
          <label>Название<input v-model="plan.name" required maxlength="120"></label>
          <label>Срок действия, дней<input
            v-model="plan.days"
            type="number"
            min="1"
            max="3660"
            required
          ></label>
          <BalanceFields
            :key="planSource?.id || 'new'"
            v-model="plan.money"
            :initial="planSource"
            :income-option="false"
          />
          <div class="actions">
            <button type="button" class="secondary" @click="showPlan = false">Отмена</button>
            <button class="primary" :disabled="busy || !planValid">{{ planSource ? 'Сохранить' : 'Создать' }}</button>
          </div>
        </form>
        <ul class="results">
          <li v-for="item in plans" :key="item.id" class="result finance-item">
            <span>{{ item.name }}<small>{{ item.days }} дн. · занятия {{ item.quantity }} · пропуски {{ item.misses }}</small></span>
            <strong>{{ formatMoney(item.amount) }}</strong>
            <button class="link" :disabled="busy" @click="openPlan(item)">Изменить</button>
            <button class="link" :disabled="busy" @click="archivePlan(item)">В архив</button>
          </li>
        </ul>
      </template>
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.sales-table
  overflow auto

  table
    width 100%
    border-collapse collapse
    text-align left
    font-variant-numeric tabular-nums

  th, td
    padding 8px
    border-bottom 1px solid var(--line)
.finance-page
  max-width 990px

.finance-month
  max-width 240px

.finance-heading, .finance-item
  display flex
  align-items center
  flex-wrap wrap
  gap 10px

  > :first-child
    margin-right auto

.finance-totals
  display grid
  grid-template-columns repeat(auto-fit, minmax(125px, 1fr))
  gap 10px
  margin 0

  > div
    min-width 0
    border-bottom 1px solid var(--line)
    padding 10px 0

  dt
    color var(--muted)

  dd
    margin 3px 0 0
    font-weight 750
    font-size clamp(15px, 2vw, 22px)

.finance-trend-row
  display grid
  grid-template-columns 36px minmax(50px, 1fr) minmax(130px, auto)
  gap 8px
  align-items center
  min-height 28px

.finance-bars
  display grid
  gap 3px

  span
    height 5px
    background var(--success)
    border-radius 5px

    + span
      background var(--accent)

.finance-editor
  max-width 470px
</style>
