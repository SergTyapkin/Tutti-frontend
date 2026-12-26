<script setup>
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { newId } from '../shared/id.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatExactMoney, moneyInput, parseMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'

const state = useWorkspace()
const route = useRoute()
const employeeCard = state.modal?.type === 'employeePayroll' ? state.modal.data : null
const { submit, busy, error } = useSubmission()
const allowed = state.can('payroll.manage')
const month = ref(state.today.slice(0, 7))
const tab = ref('calendar')
const employeeId = ref('')
const overview = ref(null)
const policy = ref(null)
const terms = ref(null)
const payment = ref(null)
const paymentEditor = useTemplateRef('paymentEditor')
const parts = { advance: 'Аванс', final: 'Основная часть' }
const advanceModes = [{ value: 'percent', label: 'Доля зарплаты' }, { value: 'fixed', label: 'Фиксированная сумма' }]
const finalMonths = [{ value: '0', label: 'Тот же месяц' }, { value: '1', label: 'Следующий месяц' }]
const date = computed(() => month.value + '-01')
const installments = computed(() => overview.value?.installments || [])
const calendarRows = computed(() => overview.value?.calendar || [])
const dates = computed(() => overview.value?.dates || [])
const employees = computed(() => (overview.value?.employees || []).map(person => ({
  label: person.name, value: person.id,
})))
const visibleRows = computed(() => installments.value.filter(item => !employeeId.value || item.employee_id === employeeId.value))
const rowsForTab = computed(() => tab.value === 'calendar' ? calendarRows.value : installments.value)
const totals = computed(() => rowsForTab.value.reduce((sum, item) => ({
  amount: sum.amount + item.amount,
  paid: sum.paid + item.paid,
  remaining: sum.remaining + item.remaining,
}), { amount: 0, paid: 0, remaining: 0 }))
const individualMode = computed(() => terms.value?.advance_mode || policy.value?.advance_mode || 'percent')
const invalidPolicy = computed(() => policy.value && advanceValue(policy.value.advance_mode, policy.value.advance_text) === null)
const invalidTerms = computed(() => terms.value && (
  (terms.value.piecework
    ? parseMoney(terms.value.individual_rate) === null || parseMoney(terms.value.group_rate) === null
    : parseMoney(terms.value.amount) === null)
  || (terms.value.advance_text !== '' && advanceValue(individualMode.value, terms.value.advance_text) === null)
))
const validPayment = computed(() => {
  const form = payment.value
  if (!form || !form.paidOn) return false
  if (form.unrecorded) return form.mayClose
  const amount = parseMoney(form.amount)
  return amount > 0 && amount <= form.limit
})

async function load() {
  await state.request('/payroll/prepare', { method: 'POST', body: { month: date.value } })
  overview.value = await state.request('/payroll?month=' + date.value)
  policy.value = overview.value.defaults
    ? {
      ...overview.value.defaults,
      final_offset: String(overview.value.defaults.final_offset),
      advance_text: displayAdvance(overview.value.defaults.advance_mode, overview.value.defaults.advance_value),
    }
    : { advance_day: 15, final_day: 31, advance_mode: 'percent', final_offset: '0', advance_text: '40' }
}

onMounted(() => {
  if (!allowed) return
  submit(async () => {
    await load()
    const employee = employeeCard?.id || route.query.employee
    if (typeof employee === 'string') {
      chooseTab('settings')
      chooseEmployee(employee)
    }
  })
})

function chooseMonth(event) {
  if (!event.target.value) return
  month.value = event.target.value
  payment.value = null
  terms.value = null
  submit(async () => {
    await load()
    if (employeeCard) chooseEmployee(employeeCard.id)
  })
}

function savePolicy() {
  if (invalidPolicy.value) return
  submit(async () => {
    const config = policy.value
    await state.request('/payroll/policy', {
      method: 'PUT',
      body: {
        month: date.value, advance_day: config.advance_day, final_day: config.final_day,
        advance_mode: config.advance_mode, advance_value: advanceValue(config.advance_mode, config.advance_text),
        final_offset: Number(config.final_offset),
      },
    })
    await load()
  })
}

function chooseEmployee(id) {
  employeeId.value = id
  const person = overview.value.employees.find(item => item.id === id)
  terms.value = person ? {
    amount: person.terms ? moneyInput(person.terms.amount) : '',
    piecework: person.terms?.individual_rate != null,
    individual_rate: person.terms?.individual_rate != null ? moneyInput(person.terms.individual_rate) : '',
    group_rate: person.terms?.group_rate != null ? moneyInput(person.terms.group_rate) : '',
    advance_day: person.terms?.advance_day ?? '',
    final_day: person.terms?.final_day ?? '',
    advance_mode: person.terms?.advance_mode || '',
    advance_text: displayAdvance(person.terms?.advance_mode || policy.value?.advance_mode, person.terms?.advance_value),
    final_offset: person.terms?.final_offset == null ? '' : String(person.terms.final_offset),
  } : null
}

function displayAdvance(mode, value) {
  if (value == null) return ''
  return mode === 'fixed' ? moneyInput(value) : String(value)
}

function advanceValue(mode, value) {
  if (mode === 'fixed') return parseMoney(value)
  return /^\d{1,3}$/.test(value) && Number(value) <= 100 ? Number(value) : null
}

function changeAdvance(form, mode) {
  form.advance_mode = mode
  form.advance_text = ''
}

function saveTerms() {
  const amount = parseMoney(terms.value.amount)
  if (invalidTerms.value) return
  submit(async () => {
    const optional = key => terms.value[key] === '' ? null : Number(terms.value[key])
    await state.request('/payroll/employees/' + employeeId.value, {
      method: 'PUT',
      body: {
        month: date.value, amount: terms.value.piecework ? 0 : amount, advance_day: optional('advance_day'),
        individual_rate: terms.value.piecework ? parseMoney(terms.value.individual_rate) : null,
        group_rate: terms.value.piecework ? parseMoney(terms.value.group_rate) : null,
        final_day: optional('final_day'), advance_mode: terms.value.advance_mode || null,
        advance_value: terms.value.advance_text === '' ? null : advanceValue(individualMode.value, terms.value.advance_text),
        final_offset: optional('final_offset'),
      },
    })
    await load()
    chooseEmployee(employeeId.value)
  })
}

function editPayment(item, entry = null) {
  const other = item.payments.filter(payment => payment.id !== entry?.id)
  const limit = item.amount - other.reduce((sum, payment) => sum + (payment.amount ?? 0), 0)
  payment.value = {
    item, entry, limit, mayClose: limit > 0 && other.every(payment => payment.amount !== null),
    amount: moneyInput(entry ? entry.amount ?? 0 : item.remaining),
    paidOn: entry?.paid_on ?? overview.value.today,
    unrecorded: !!entry && entry.amount === null,
    excluded: entry?.excluded_from_expenses ?? false,
    requestId: newId(),
  }
  void nextTick(() => paymentEditor.value?.scrollIntoView({ block: 'nearest' }))
}

function chooseTab(value) {
  tab.value = value
  if (value === 'settings' && overview.value && employeeId.value) chooseEmployee(employeeId.value)
}

function pay() {
  const form = payment.value
  if (!validPayment.value) return
  submit(async () => {
    const path = '/payroll/installments/' + form.item.id + '/payments'
    await state.request(form.entry ? path + '/' + form.entry.id : path, {
      method: form.entry ? 'PUT' : 'POST',
      body: {
        ...(form.entry ? { version: form.entry.version } : { request_id: form.requestId }),
        amount: form.unrecorded ? null : parseMoney(form.amount),
        paid_on: form.paidOn, excluded_from_expenses: form.excluded,
      },
    })
    payment.value = null
    await load()
  })
}
</script>

<template>
  <section class="page payroll-page">
    <header v-if="!employeeCard" class="page-header">
      <h1>Финансы · Зарплаты</h1>
      <RouterLink v-if="state.can('finance.manage')" class="secondary" to="/finance">Доходы и расходы</RouterLink>
    </header>
    <p v-if="!allowed" class="muted">У вас нет доступа к зарплатам.</p>
    <div v-else class="form">
      <label class="month-field">Месяц
        <input
          type="month"
          :value="month"
          :disabled="busy"
          @change="chooseMonth"
        >
      </label>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <div v-if="!employeeCard" class="tabs">
        <button :class="{ chosen: tab === 'calendar' }" @click="chooseTab('calendar')">По датам</button>
        <button :class="{ chosen: tab === 'employees' }" @click="chooseTab('employees')">По сотрудникам</button>
        <button :class="{ chosen: tab === 'settings' }" @click="chooseTab('settings')">Настройки</button>
      </div>
      <Transition name="fade">
        <form
          v-if="payment"
          ref="paymentEditor"
          class="form payroll-editor"
          @submit.prevent="pay"
        >
          <h2>{{ payment.item.name }} · {{ parts[payment.item.part] }}</h2>
          <p>Доступно к учёту {{ formatExactMoney(payment.limit) }}</p>
          <DeadlinePicker
            mode="date"
            field="Дата выплаты"
            :date="payment.paidOn"
            :max-date="overview.today"
            @save="payment.paidOn = $event"
          />
          <label class="inline"><input v-model="payment.unrecorded" type="checkbox"> Отметить выплаченным без суммы</label>
          <label v-if="!payment.unrecorded">Сумма выплаты, ₽
            <input v-model="payment.amount" inputmode="decimal" required>
          </label>
          <label v-if="!payment.unrecorded" class="inline">
            <input v-model="payment.excluded" type="checkbox"> Не учитывать в расходах
          </label>
          <div class="actions">
            <button
              type="button"
              class="secondary"
              :disabled="busy"
              @click="payment = null"
            >
              Отмена
            </button>
            <button class="primary" :disabled="busy || !validPayment">Отметить выплату</button>
          </div>
        </form>
      </Transition>
      <template v-if="overview && tab !== 'settings'">
        <dl class="payroll-totals">
          <div><dt>К выплате</dt><dd>{{ formatExactMoney(totals.amount) }}</dd></div>
          <div><dt>Выплачено с суммой</dt><dd>{{ formatExactMoney(totals.paid) }}</dd></div>
          <div><dt>Осталось</dt><dd>{{ formatExactMoney(totals.remaining) }}</dd></div>
        </dl>
        <p v-if="!rowsForTab.length" class="muted">На этот месяц выплат нет.</p>
        <template v-if="tab === 'calendar'">
          <details v-for="group in dates" :key="group.day" class="payroll-group">
            <summary>
              <strong>{{ formatDay(group.day) }}</strong>
              <span>{{ formatExactMoney(group.amount) }} · осталось {{ formatExactMoney(group.remaining) }}</span>
            </summary>
            <ul class="results">
              <li v-for="item in calendarRows.filter(row => row.due_on === group.day)" :key="item.id" class="result">
                <span>{{ item.name }}<small>{{ parts[item.part] }} · осталось {{ formatExactMoney(item.remaining) }}</small></span>
                <button
                  v-if="item.remaining"
                  class="link"
                  :disabled="busy"
                  @click="editPayment(item)"
                >
                  Отметить выплату
                </button>
              </li>
            </ul>
          </details>
        </template>
        <template v-else>
          <ChoiceMenu
            v-model="employeeId"
            label="Сотрудник"
            :options="[{ value: '', label: 'Все сотрудники' }, ...employees]"
          />
          <details v-for="item in visibleRows" :key="item.id" class="payroll-group">
            <summary>
              <strong>{{ item.name }} · {{ parts[item.part] }}</strong>
              <span>{{ formatDay(item.due_on) }} · осталось {{ formatExactMoney(item.remaining) }}</span>
            </summary>
            <p>План {{ formatExactMoney(item.amount) }}</p>
            <p v-for="entry in item.payments" :key="entry.id">
              {{ formatDay(entry.paid_on) }} · {{ entry.amount == null ? 'Отмечено без суммы' : formatExactMoney(entry.amount) }}
              <span v-if="entry.amount != null && entry.excluded_from_expenses" class="muted"> · не учтено в расходах</span>
              <button class="link" :disabled="busy" @click="editPayment(item, entry)">Исправить</button>
            </p>
            <button
              v-if="item.remaining"
              class="link"
              :disabled="busy"
              @click="editPayment(item)"
            >
              Отметить выплату
            </button>
          </details>
        </template>
      </template>
      <template v-else-if="overview && policy">
        <form v-if="!employeeCard || !overview.defaults" class="form payroll-editor" @submit.prevent="savePolicy">
          <h2>Общий график выплат</h2>
          <div class="fields">
            <label>Число аванса<input
              v-model.number="policy.advance_day"
              type="number"
              min="1"
              max="31"
              required
            ></label>
            <label>Число основной части<input
              v-model.number="policy.final_day"
              type="number"
              min="1"
              max="31"
              required
            ></label>
          </div>
          <div class="field">
            Месяц основной выплаты
            <ChoiceMenu v-model="policy.final_offset" label="Месяц основной выплаты" :options="finalMonths" />
          </div>
          <div class="field">
            Расчёт аванса
            <ChoiceMenu
              :model-value="policy.advance_mode"
              label="Расчёт аванса"
              :options="advanceModes"
              @update:model-value="changeAdvance(policy, $event)"
            />
          </div>
          <label>{{ policy.advance_mode === 'fixed' ? 'Аванс, ₽' : 'Доля аванса, %' }}
            <input v-model.trim="policy.advance_text" inputmode="decimal" required>
          </label>
          <button class="secondary" :disabled="busy || invalidPolicy">Сохранить общий график</button>
        </form>
        <section class="form payroll-editor">
          <h2>Индивидуальные условия</h2>
          <ChoiceMenu
            v-if="!employeeCard"
            :model-value="employeeId"
            label="Сотрудник"
            :options="employees"
            @update:model-value="chooseEmployee"
          />
          <form v-if="terms" class="form" @submit.prevent="saveTerms">
            <label class="inline"><input v-model="terms.piecework" type="checkbox"> Сдельная зарплата</label>
            <template v-if="terms.piecework">
              <label>За индивидуальное занятие, ₽
                <input v-model="terms.individual_rate" inputmode="decimal" required>
              </label>
              <label>За групповое занятие, ₽
                <input v-model="terms.group_rate" inputmode="decimal" required>
              </label>
            </template>
            <label v-else>Зарплата за месяц, ₽<input v-model="terms.amount" inputmode="decimal" required></label>
            <p v-if="overview.employees.find(item => item.id === employeeId)?.lessons" class="muted">
              Проведено индивидуальных · {{ overview.employees.find(item => item.id === employeeId).lessons.individual }},
              групповых · {{ overview.employees.find(item => item.id === employeeId).lessons.group }}
            </p>
            <div class="fields">
              <label>Число аванса<input
                v-model.number="terms.advance_day"
                type="number"
                min="1"
                max="31"
                placeholder="Общее"
              ></label>
              <label>Число основной части<input
                v-model.number="terms.final_day"
                type="number"
                min="1"
                max="31"
                placeholder="Общее"
              ></label>
            </div>
            <ChoiceMenu
              v-model="terms.final_offset"
              label="Месяц основной выплаты сотрудника"
              :options="[{ value: '', label: 'Общий месяц выплаты' }, ...finalMonths]"
            />
            <ChoiceMenu
              :model-value="terms.advance_mode"
              label="Расчёт аванса сотрудника"
              :options="[{ value: '', label: 'Общий способ расчёта' }, ...advanceModes]"
              @update:model-value="changeAdvance(terms, $event)"
            />
            <label>{{ individualMode === 'fixed' ? 'Аванс, ₽' : 'Доля аванса, %' }}
              <input v-model.trim="terms.advance_text" inputmode="decimal" placeholder="По общим условиям">
            </label>
            <button class="secondary" :disabled="busy || invalidTerms">Сохранить условия</button>
          </form>
        </section>
      </template>
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.payroll-page
  max-width 990px

.month-field, .payroll-editor
  max-width 465px

.payroll-editor
  border 1px solid var(--line)
  padding 12px
  border-radius 8px

.payroll-totals
  display grid
  grid-template-columns repeat(auto-fit, minmax(130px, 1fr))
  gap 10px
  margin 0

  dd
    margin 3px 0 0
    font-weight 750

.payroll-group
  border-bottom 1px solid var(--line)
  padding 8px 0

  summary > span
    margin-left 8px
    color var(--muted)
</style>
