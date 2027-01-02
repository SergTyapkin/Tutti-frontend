<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { Settings2 } from '@lucide/vue'
import DayPicker from '../calendar/DayPicker.vue'
import ActionIcon from '../shared/ActionIcon.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import DisclosurePanel from '../shared/DisclosurePanel.vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatMoney, moneyInput, parseMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'
import PayrollTimeline from './PayrollTimeline.vue'
import { salaryParts } from './payrollLabels.js'

const { employeeCard } = defineProps({ employeeCard: { type: Object, default: null } })
const state = useWorkspace()
const route = useRoute()
const { submit, busy, error } = useSubmission()
const allowed = state.can('payroll.manage')
const date = ref(state.today.slice(0, 7) + '-01')
const showSettings = ref(Boolean(employeeCard || route.query.employee))
const employeeId = ref('')
const overview = ref(null)
const policy = ref(null)
const terms = ref(null)
const advanceModes = [{ value: 'percent', label: 'Доля зарплаты' }, { value: 'fixed', label: 'Фиксированная сумма' }]
const finalMonths = [{ value: '0', label: 'Тот же месяц' }, { value: '1', label: 'Следующий месяц' }]
const calendarRows = computed(() => overview.value?.calendar || [])
const timeline = computed(() => {
  const groups = new Map((overview.value?.dates || []).map(group => [group.day, { ...group, items: [] }]))
  for (const item of calendarRows.value) groups.get(item.due_on).items.push(item)
  return [...groups.values()]
})
const installments = computed(() => {
  const rows = [...calendarRows.value, ...(overview.value?.installments || [])]
  return [...new Map(rows.map(item => [item.id, item])).values()]
    .sort((a, b) => a.due_on.localeCompare(b.due_on) || a.name.localeCompare(b.name, 'ru'))
})
const employees = computed(() => (overview.value?.employees || []).map(person => ({
  label: person.name, value: person.id,
})))
const visibleRows = computed(() => installments.value.filter(item => !employeeId.value || item.employee_id === employeeId.value))
const totals = computed(() => calendarRows.value.reduce((sum, item) => ({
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
    if (typeof employee === 'string') chooseEmployee(employee)
  })
})

function chooseMonth(value) {
  if (value === date.value) return
  date.value = value
  submit(async () => {
    await load()
    if (showSettings.value && employeeId.value) chooseEmployee(employeeId.value)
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
  state.open('salaryPayment', { item, entry, onSaved: () => submit(load) })
}

function toggleSettings() {
  showSettings.value = !showSettings.value
  if (showSettings.value && employeeId.value) chooseEmployee(employeeId.value)
}
</script>

<template>
  <section class="payroll-page">
    <p v-if="!allowed" class="muted">У вас нет доступа к зарплатам.</p>
    <div v-else class="form">
      <header class="payroll-header">
        <DayPicker
          :date="date"
          :disabled="busy"
          month-only
          @select="chooseMonth"
        />
        <button
          v-if="!employeeCard && overview"
          type="button"
          class="payroll-settings"
          :disabled="busy"
          :aria-expanded="showSettings"
          @click="toggleSettings"
        >
          <Settings2 :size="16" /> {{ showSettings ? 'К выплатам' : 'Настройки выплат' }}
        </button>
      </header>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <Transition name="fade" mode="out-in">
        <div v-if="overview && !showSettings" class="form">
          <dl v-if="timeline.length" class="payroll-totals">
            <div><dt>По графику</dt><dd>{{ formatMoney(totals.amount) }}</dd></div>
            <div><dt>Выплачено</dt><dd>{{ formatMoney(totals.paid) }}</dd></div>
            <div><dt>Осталось</dt><dd>{{ formatMoney(totals.remaining) }}</dd></div>
          </dl>
          <PayrollTimeline
            v-if="timeline.length"
            :groups="timeline"
            :busy="busy"
            @pay="editPayment"
          />
          <p v-else class="muted">На этот месяц выплат по графику нет.</p>
          <DisclosurePanel v-if="installments.length" label="Полный список выплат">
            <ChoiceMenu
              v-model="employeeId"
              label="Сотрудник"
              :options="[{ value: '', label: 'Все сотрудники' }, ...employees]"
            />
            <p v-if="!visibleRows.length" class="muted">У этого сотрудника выплат за месяц нет.</p>
            <ul v-else class="payroll-list">
              <li v-for="item in visibleRows" :key="item.id" class="payroll-record">
                <header class="payroll-record-heading">
                  <span>
                    <strong>{{ item.name }}</strong>
                    <small>{{ salaryParts[item.part] }} · {{ formatDay(item.due_on) }}</small>
                  </span>
                  <strong>{{ formatMoney(item.amount) }}</strong>
                </header>
                <ul v-if="item.payments.length" class="payment-list">
                  <li v-for="entry in item.payments" :key="entry.id" class="payment-entry">
                    <span>
                      {{ formatDay(entry.paid_on) }} · {{ entry.amount == null ? 'Отмечено без суммы' : formatMoney(entry.amount) }}
                      <small v-if="entry.amount != null && entry.excluded_from_expenses">Не учтено в расходах</small>
                    </span>
                    <ActionIcon label="Исправить выплату" :disabled="busy" @click="editPayment(item, entry)" />
                  </li>
                </ul>
                <footer v-if="item.remaining" class="payroll-record-heading">
                  <small>Осталось {{ formatMoney(item.remaining) }}</small>
                  <button
                    type="button"
                    class="link"
                    :disabled="busy"
                    @click="editPayment(item)"
                  >
                    Отметить выплату
                  </button>
                </footer>
              </li>
            </ul>
          </DisclosurePanel>
        </div>
        <div v-else-if="overview && policy" class="form">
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
        </div>
      </Transition>
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.payroll-header, .payroll-record-heading, .payment-entry
  display flex
  align-items center
  justify-content space-between
  flex-wrap wrap
  gap 5px 12px

.payroll-settings
  color var(--muted)
  padding 6px 0
  gap 5px
  font-size 13px

  &:hover, &:focus-visible
    color var(--text)

.payroll-editor
  max-width 465px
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

.payroll-list, .payment-list
  display grid
  gap 8px
  padding 0
  margin 0
  list-style none

.payroll-record
  display grid
  gap 8px
  padding 10px 12px
  border 1px solid var(--line)
  border-radius 8px

  small
    display block
    color var(--muted)

.payment-entry
  padding-block 4px
  border-top 1px solid var(--line)
</style>
