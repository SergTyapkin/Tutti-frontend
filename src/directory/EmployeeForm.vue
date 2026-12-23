<script setup>
import { computed, onMounted, reactive, ref, useTemplateRef } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { shortTime } from '../shared/time.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import ShareLink from '../shared/ShareLink.vue'
import InstrumentMenu from './InstrumentMenu.vue'
import WorkTimeRange from './WorkTimeRange.vue'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const original = state.modal.data
const positions = ref([])
const ready = ref(false)
const invitation = ref('')
const bookable = ref(false)
const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
const removeDayPopup = useTemplateRef('removeDayPopup')
const pendingDay = ref(null)
const hours = ref({})
let shiftId = 0
const shifts = computed(() => Object.values(hours.value).flat())
const validClock = value => /^(?:0[8-9]|1\d|2[0-2]):[0-5]\d$|^23:00$/.test(value)
const invalidDays = computed(() => new Set(
  Object.entries(hours.value)
    .filter(([, day]) => !validDay(day))
    .map(([weekday]) => Number(weekday)),
))
const instruments = ref([])
const knownInstruments = computed(() => state.employees.flatMap(person => person.instruments))
const invalidBooking = computed(() => bookable.value && (
  !instruments.value.length || instruments.value.length > 50 || !shifts.value.length || invalidDays.value.size
))
const form = reactive({
  name: '',
  position_id: '',
  position_ids: [],
  manager_id: state.session.employee.id,
})
const managers = computed(() => state.employees.filter(person => person.id !== original.id).map(person => ({
  value: person.id,
  label: [person.name, person.position].filter(Boolean).join(' · '),
})))
const options = computed(() => positions.value.map(item => ({
  value: item.id,
  label: item.name,
  disabled: !item.permissions.every(permission => {
    const levels = { own: 1, reports: 2, organization: 3 }
    return (levels[state.session.scopes[permission]] || 0) >= levels[item.scopes?.[permission] || 'organization']
  }),
})))

onMounted(() => submit(async () => {
  positions.value = await state.request('/positions')
  if (original.id || original.restored) {
    const data = original.restored ? original : await state.request('/employees/' + original.id)
    form.name = data.name
    form.position_id = data.position_id
    form.position_ids = data.position_ids || []
    form.manager_id = data.manager_id
    form.version = data.version
    instruments.value = [...data.instruments]
    bookable.value = !!data.schedule
    if (bookable.value) {
      for (const { weekday, opens, closes } of data.schedule.days) {
        addShift(weekday, shortTime(opens), shortTime(closes))
      }
    }
  }
  ready.value = true
}))

function values() {
  const days = shifts.value.map(({ weekday, opens, closes }) => ({ weekday, opens, closes }))
  const schedule = bookable.value ? { days } : null
  const position_ids = [...new Set([form.position_id, ...form.position_ids].filter(Boolean))]
  return { ...form, position_ids, instruments: [...instruments.value], schedule }
}

function validDay(day) {
  const sorted = [...day].sort((a, b) => a.opens.localeCompare(b.opens))
  return sorted.every(({ opens, closes }, index) =>
    validClock(opens) && validClock(closes) && closes > opens
    && (!index || sorted[index - 1].closes <= opens),
  )
}

function addShift(weekday, opens = '', closes = '') {
  const day = hours.value[weekday] ??= []
  day.push({ id: ++shiftId, weekday, opens, closes })
}

function removeShift(weekday, id) {
  const remaining = hours.value[weekday].filter(shift => shift.id !== id)
  if (remaining.length) hours.value[weekday] = remaining
  else delete hours.value[weekday]
}

function toggleDay(weekday, event) {
  if (event.target.checked) {
    addShift(weekday)
    return
  }
  if (!hours.value[weekday]?.length) return

  event.target.checked = true
  pendingDay.value = weekday
  removeDayPopup.value.showPopover()
}

function confirmRemoveDay() {
  delete hours.value[pendingDay.value]
  removeDayPopup.value.hidePopover()
}

function createPosition() {
  state.employeeDraft = { ...original, ...values() }
  state.navigate('/positions', { create: '1' })
}

function reissue() {
  submit(async () => {
    const response = await state.request('/employees/' + original.id + '/invite', { method: 'POST' })
    invitation.value = response.invitation
  })
}

function save() {
  if (invalidBooking.value) return

  submit(async () => {
    const result = await state.request(original.id ? '/employees/' + original.id : '/employees', {
      method: original.id ? 'PUT' : 'POST',
      body: values(),
    })
    if (original.id) {
      state.employees = state.employees.map(person =>
        person.id === result.id ? { ...person, ...result } : person,
      )
      if (original.id === state.session.employee.id) state.session = await state.request('/session')
      state.close()
    } else {
      invitation.value = result.invitation
    }
    await state.load()
  })
}
</script>

<template>
  <section v-if="invitation" class="form">
    <h3>Приглашение для {{ form.name }}</h3>
    <p class="muted">Передайте ссылку только сотруднику. Она действует до установки пароля или выпуска новой ссылки.</p>
    <ShareLink :url="invitation" />
    <button class="primary" @click="state.close()">Готово</button>
  </section>
  <form v-else-if="ready" class="form" @submit.prevent="save">
    <label>Имя и фамилия<input
      v-model.trim="form.name"
      autofocus
      required
      maxlength="120"
    ></label>
    <div class="field">
      Основная должность
      <ChoiceMenu
        v-model="form.position_id"
        label="Должность"
        :options="options"
        :action="state.can('positions.manage') ? 'Создать должность' : ''"
        @action="createPosition"
      />
    </div>
    <details v-if="options.some(item => item.value !== form.position_id)">
      <summary>Дополнительные должности</summary>
      <div class="form">
        <label v-for="item in options.filter(option => option.value !== form.position_id)" :key="item.value" class="inline">
          <input
            v-model="form.position_ids"
            type="checkbox"
            :value="item.value"
            :disabled="item.disabled"
          >
          {{ item.label }}
        </label>
      </div>
    </details>
    <div v-if="form.manager_id !== null" class="field">
      Прямой руководитель
      <ChoiceMenu v-model="form.manager_id" label="Прямой руководитель" :options="managers" />
    </div>
    <label class="inline"><input v-model="bookable" type="checkbox"> Ведёт приём</label>
    <Transition name="fade">
      <div v-if="bookable" class="form">
        <InstrumentMenu v-model="instruments" :options="knownInstruments" />
        <fieldset class="work-schedule">
          <legend>Рабочее время</legend>
          <p class="muted">Отметьте рабочие дни и укажите время для каждого.</p>
          <div v-for="(label, number) in weekdays" :key="label" class="work-day">
            <label class="inline">
              <input
                type="checkbox"
                :checked="!!hours[number]"
                @change="toggleDay(number, $event)"
              >
              {{ label }}
            </label>
            <Transition name="fade">
              <div v-if="hours[number]" class="work-periods">
                <TransitionGroup name="fade">
                  <div v-for="(shift, index) in hours[number]" :key="shift.id" class="work-period">
                    <WorkTimeRange
                      v-model:opens="shift.opens"
                      v-model:closes="shift.closes"
                      :label="`${label}, интервал ${index + 1}`"
                    />
                    <button
                      type="button"
                      class="link"
                      :aria-label="`Удалить интервал ${index + 1}, ${label}`"
                      @click="removeShift(number, shift.id)"
                    >
                      Удалить
                    </button>
                  </div>
                </TransitionGroup>
                <p
                  v-if="invalidDays.has(number) && hours[number].every(shift => shift.opens && shift.closes)"
                  class="alert"
                  role="alert"
                >
                  Проверьте время в пределах 08:00–23:00 и отсутствие пересечений.
                </p>
                <button type="button" class="link" @click="addShift(number)">+ Добавить интервал</button>
              </div>
            </Transition>
          </div>
        </fieldset>
        <div
          ref="removeDayPopup"
          class="date-panel remove-work-day"
          popover="auto"
          role="alertdialog"
          aria-label="Удаление рабочих интервалов"
        >
          <strong>{{ weekdays[pendingDay] }}</strong>
          <p>Удалить все рабочие интервалы этого дня? Восстановить их не получится.</p>
          <div class="actions">
            <button
              type="button"
              class="secondary"
              autofocus
              @click="removeDayPopup.hidePopover()"
            >
              Отмена
            </button>
            <button
              type="button"
              class="danger"
              @click="confirmRemoveDay"
            >
              Удалить интервалы
            </button>
          </div>
        </div>
      </div>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy || !form.position_id || !!invalidBooking">
      {{ original.id ? 'Сохранить' : 'Создать приглашение' }}
    </button>
    <button
      v-if="original.id && !original.active"
      type="button"
      class="link"
      :disabled="busy"
      @click="reissue"
    >
      Заменить прежнюю ссылку приглашения
    </button>
  </form>
  <p v-else class="muted">{{ error || 'Загрузка…' }}</p>
</template>

<style lang="stylus" scoped>
.work-schedule
  display grid
  gap 8px

.remove-work-day
  inset 0
  margin auto
  padding 16px
  width 360px
  max-width calc(100vw - 32px)

  p
    margin-block 8px 12px

.work-day
  display grid
  gap 6px

  .work-periods
    display grid
    gap 8px
    margin-inline-start 24px

  .work-period
    display grid
    border-bottom 1px solid var(--line)
    padding-bottom 5px

    .link
      justify-self end

  .fade-leave-active
    pointer-events none
</style>
