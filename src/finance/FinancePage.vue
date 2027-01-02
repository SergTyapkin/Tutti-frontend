<script setup>
import { computed, defineAsyncComponent, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import DayPicker from '../calendar/DayPicker.vue'
import BalanceFields from '../directory/BalanceFields.vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { balanceLabels, formatMoney, moneyInput, parseMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'
import { newId } from '../shared/id.js'
import ActionIcon from '../shared/ActionIcon.vue'

const state = useWorkspace()
const route = useRoute()
const router = useRouter()
const PayrollPage = defineAsyncComponent(() => import('./PayrollPage.vue'))
const { submit, busy, error } = useSubmission()
const allowed = state.can('finance.manage')
const canManagePayroll = state.can('payroll.manage')
const month = ref(state.today.slice(0, 7))
const financeTab = ref('overview')
const tab = computed(() => canManagePayroll && (!allowed || route.path === '/finance/payroll')
  ? 'payroll'
  : financeTab.value)
const tabs = [
  { value: 'overview', label: 'Доходы и расходы', visible: allowed },
  { value: 'history', label: 'История операций', visible: allowed },
  { value: 'plans', label: 'Абонементы', visible: allowed },
  { value: 'payroll', label: 'Зарплаты', visible: canManagePayroll },
].filter(item => item.visible)
const months = ref([])
const expenses = ref([])
const manualIncome = ref([])
const incomeDraft = ref(null)
const deletingIncome = ref(null)
const entryDraft = ref(null)
const entryValues = ref(null)
const expenseSections = computed(() => [
  { title: 'Регулярные', rows: expenses.value.filter(item => item.recurring) },
  { title: 'Разовые', rows: expenses.value.filter(item => !item.recurring) },
])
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
  manualIncome.value = result.manual_income || []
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
  if (value === 'payroll') {
    if (tab.value !== 'payroll') void router.push('/finance/payroll')
    return
  }
  financeTab.value = value
  if (route.path === '/finance/payroll') void router.push('/finance')
}

function refresh(value) {
  if (!allowed || !['finance', 'payroll'].includes(route.name)) return
  if (value === 'history') submit(() => loadHistory())
  if (value === 'plans') submit(loadPlans)
  if (value === 'overview') submit(loadOverview)
}

watch(tab, refresh, { immediate: true })

function selectMonth(value) {
  if (!value || value === month.value) return
  month.value = value
  expense.value = null
  deleting.value = null
  incomeDraft.value = null
  deletingIncome.value = null
  entryDraft.value = null
  refresh(tab.value)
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

function editIncome(item) {
  incomeDraft.value = item
    ? { ...item, amountText: moneyInput(item.amount) }
    : { id: newId(), title: '', amountText: '' }
}

function saveIncome() {
  const { id, title, amountText, version } = incomeDraft.value
  const amount = parseMoney(amountText)
  if (!amount || !title.trim()) return
  submit(async () => {
    await state.request('/finance/income/' + id, {
      method: 'PUT',
      body: { month: date.value, title, amount, version },
    })
    incomeDraft.value = null
    await loadOverview()
  })
}

function removeIncome(item) {
  submit(async () => {
    await state.request('/finance/income/' + item.id + '?version=' + item.version, { method: 'DELETE' })
    deletingIncome.value = null
    await loadOverview()
  })
}

function editEntry(item) {
  entryValues.value = null
  entryDraft.value = item
}

function saveEntry() {
  if (!entryValues.value) return
  const { client_id: clientId, id, version } = entryDraft.value
  const { amount, quantity, price, misses, excluded_from_income } = entryValues.value
  submit(async () => {
    await state.request('/clients/' + clientId + '/top-ups/' + id, {
      method: 'PUT',
      body: { amount, quantity, price, misses, excluded_from_income, version },
    })
    entryDraft.value = null
    await loadHistory()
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
    <p v-if="!tabs.length" class="muted">У вас нет доступа к финансам.</p>
    <div v-else class="form">
      <nav class="tabs finance-tabs" aria-label="Разделы финансов">
        <button
          v-for="item in tabs"
          :key="item.value"
          type="button"
          :class="{ chosen: tab === item.value }"
          :aria-current="tab === item.value ? 'page' : undefined"
          :disabled="busy"
          @click="choose(item.value)"
        >
          {{ item.label }}
        </button>
      </nav>
      <DayPicker
        v-if="tab === 'overview' || tab === 'history'"
        :date="date"
        :disabled="busy"
        month-only
        @select="selectMonth($event.slice(0, 7))"
      />
      <p v-if="error && tab !== 'payroll'" class="alert" role="alert">{{ error }}</p>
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
                <th scope="row">
                  <button class="link" :disabled="busy" @click="selectMonth(item.month.slice(0, 7))">
                    {{ formatDay(item.month, { month: 'long', year: 'numeric' }) }}
                  </button>
                </th>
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
          <h2>Доходы вручную</h2>
          <button class="secondary" :disabled="busy || month > state.today.slice(0, 7)" @click="editIncome(null)">+ доход</button>
        </div>
        <p class="muted">Пополнения и продажи автоматически учитываются по истории операций.</p>
        <form v-if="incomeDraft" class="form finance-editor" @submit.prevent="saveIncome">
          <label>Название <input v-model.trim="incomeDraft.title" maxlength="120" required></label>
          <label>Сумма, ₽ <input v-model="incomeDraft.amountText" inputmode="decimal" required></label>
          <div class="actions">
            <button type="button" class="secondary" @click="incomeDraft = null">Отмена</button>
            <button class="primary" :disabled="busy || !parseMoney(incomeDraft.amountText)">
              {{ incomeDraft.version ? 'Сохранить' : '+ доход' }}
            </button>
          </div>
        </form>
        <ul v-if="manualIncome.length" class="results">
          <li v-for="item in manualIncome" :key="item.id" class="money-row">
            <span>{{ item.title }}</span>
            <strong>{{ formatMoney(item.amount) }}</strong>
            <div class="money-actions">
              <template v-if="deletingIncome === item.id">
                <button class="link" @click="deletingIncome = null">Отмена</button>
                <ActionIcon
                  remove
                  label="Подтвердить удаление дохода"
                  :disabled="busy"
                  @click="removeIncome(item)"
                />
              </template>
              <template v-else>
                <ActionIcon label="Изменить доход" :disabled="busy" @click="editIncome(item)" />
                <ActionIcon
                  remove
                  label="Удалить доход"
                  :disabled="busy"
                  @click="deletingIncome = item.id"
                />
              </template>
            </div>
          </li>
        </ul>
        <div class="finance-heading">
          <h2>Расходы</h2>
          <button class="secondary" :disabled="busy" @click="edit(null)">+ расход</button>
        </div>
        <p v-if="total.planned" class="muted">Запланировано {{ formatMoney(total.planned) }}</p>
        <form v-if="expense" class="form finance-editor" @submit.prevent="saveExpense">
          <label>Название<input v-model="expense.title" required maxlength="120"></label>
          <label>Сумма, ₽<input v-model="expense.amountText" inputmode="decimal" required></label>
          <label class="inline"><input v-model="expense.recurring" type="checkbox"> Регулярный</label>
          <label class="inline"><input v-model="expense.paid" type="checkbox"> Учтён в расходах</label>
          <div class="actions">
            <button type="button" class="secondary" @click="expense = null">Отмена</button>
            <button class="primary" :disabled="busy || !parseMoney(expense.amountText)">{{ expense.id ? 'Сохранить' : '+ расход' }}</button>
          </div>
        </form>
        <section v-for="section in expenseSections" :key="section.title" class="form">
          <h3>{{ section.title }}</h3>
          <p v-if="!section.rows.length" class="muted">Расходов за месяц нет.</p>
          <div v-else role="table" :aria-label="section.title + ' расходы'">
            <div class="money-row muted" role="row">
              <span role="columnheader">Название</span>
              <strong role="columnheader">Сумма</strong>
              <span role="columnheader" aria-label="Действия" />
            </div>
            <div
              v-for="item in section.rows"
              :key="item.id"
              class="money-row"
              role="row"
            >
              <span role="cell">
                {{ item.title }}
                <small class="muted">{{ item.paid ? 'Учтён' : 'Запланирован' }}</small>
              </span>
              <strong role="cell">{{ formatMoney(item.amount) }}</strong>
              <div class="money-actions" role="cell">
                <template v-if="deleting === item.id">
                  <button class="link" @click="deleting = null">Отмена</button>
                  <ActionIcon
                    remove
                    label="Подтвердить удаление расхода"
                    :disabled="busy"
                    @click="removeExpense(item)"
                  />
                </template>
                <template v-else-if="item.source !== 'payroll'">
                  <ActionIcon label="Изменить расход" :disabled="busy" @click="edit(item)" />
                  <ActionIcon
                    remove
                    label="Удалить расход"
                    :disabled="busy"
                    @click="deleting = item.id"
                  />
                </template>
              </div>
            </div>
          </div>
        </section>
        <p v-if="payrollTotal && !state.can('payroll.manage')" class="muted">Выплаты зарплат · {{ formatMoney(payrollTotal) }}</p>
      </template>
      <template v-else-if="tab === 'history'">
        <form v-if="entryDraft" class="form finance-editor" @submit.prevent="saveEntry">
          <h3>{{ entryDraft.client }} · {{ balanceLabels[entryDraft.kind] }}</h3>
          <BalanceFields :key="entryDraft.id" v-model="entryValues" :initial="entryDraft" />
          <div class="actions">
            <button type="button" class="secondary" @click="entryDraft = null">Отмена</button>
            <button class="primary" :disabled="busy || !entryValues">Сохранить</button>
          </div>
        </form>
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
            <ActionIcon
              v-if="item.kind === 'top_up' && state.scope('balances.write') === 'organization'"
              label="Изменить пополнение"
              :disabled="busy"
              @click="editEntry(item)"
            />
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
        <section v-if="expenseHistory.length" class="form">
          <h3>Изменения расходов</h3>
          <ul class="results">
            <li v-for="item in expenseHistory" :key="item.id" class="result">
              <span>
                {{ item.title }} · {{ expenseActions[item.action] }}
                <small>{{ item.actor }} · {{ timestamp(item.created_at) }}</small>
              </span>
              <strong>{{ formatMoney(item.amount) }}</strong>
            </li>
          </ul>
        </section>
        <section v-if="membershipHistory.length" class="form">
          <h3>Остатки проданных абонементов</h3>
          <ul class="results">
            <li v-for="item in membershipHistory" :key="item.id" class="result">
              <span>
                {{ item.client }} · {{ item.name }}
                <small>До {{ formatDay(item.expires_on) }} · пропуски {{ item.misses }}</small>
                <small v-if="item.returned_on">Возвращён и закрыт · {{ formatDay(item.returned_on) }}</small>
                <small v-if="item.deleted_on">Удалён из карточки · {{ formatDay(item.deleted_on) }}</small>
              </span>
              <strong>{{ formatMoney(item.amount) }}</strong>
            </li>
          </ul>
        </section>
        <p v-if="!entries.length && !expenseHistory.length && !membershipHistory.length && !busy" class="muted">
          Операций за месяц нет.
        </p>
      </template>
      <template v-else-if="tab === 'plans'">
        <div class="finance-heading">
          <h2>Абонементы для продажи</h2>
          <button class="secondary" :disabled="busy" @click="openPlan()">+ абонемент</button>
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
            <button class="primary" :disabled="busy || !planValid">{{ planSource ? 'Сохранить' : '+ абонемент' }}</button>
          </div>
        </form>
        <ul class="results">
          <li v-for="item in plans" :key="item.id" class="result finance-item">
            <span>{{ item.name }}<small>{{ item.days }} дн. · занятия {{ item.quantity }} · пропуски {{ item.misses }}</small></span>
            <strong>{{ formatMoney(item.amount) }}</strong>
            <ActionIcon label="Изменить шаблон абонемента" :disabled="busy" @click="openPlan(item)" />
            <button class="link" :disabled="busy" @click="archivePlan(item)">В архив</button>
          </li>
        </ul>
      </template>
      <PayrollPage v-else-if="tab === 'payroll'" />
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.money-row
  display grid
  grid-template-columns minmax(0, 1fr) clamp(70px, 22%, 150px) 76px
  align-items center
  gap 8px
  padding-block 6px
  border-bottom 1px solid var(--line)

  span
    overflow-wrap anywhere

  small
    display block

  strong
    text-align right
    font-variant-numeric tabular-nums

.money-actions
  display flex
  justify-content flex-end
  align-items center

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

.finance-tabs
  flex-wrap wrap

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
