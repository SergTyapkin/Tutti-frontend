<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { shortTime } from '../shared/time.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import ShareLink from '../shared/ShareLink.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const original = state.modal.data
const positions = ref([])
const ready = ref(false)
const invitation = ref('')
const bookable = ref(false)
const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье']
const hours = ref({})
const shifts = computed(() => Object.values(hours.value))
const validSchedule = computed(() => shifts.value.length > 0 && shifts.value.every(
  shift => shift.opens && shift.closes > shift.opens,
))
const instruments = ref('')
const form = reactive({
  name: '',
  position_id: '',
  manager_id: state.session.employee.id,
})
const managers = computed(() => state.employees.filter(person => person.id !== original.id).map(person => ({
  value: person.id,
  label: [person.name, person.position].filter(Boolean).join(' · '),
})))
const options = computed(() => positions.value.map(item => ({
  value: item.id,
  label: item.name,
  disabled: !item.permissions.every(permission => state.can(permission)),
})))

onMounted(() => submit(async () => {
  positions.value = await state.request('/positions')
  if (original.id || original.restored) {
    const data = original.restored ? original : await state.request('/employees/' + original.id)
    form.name = data.name
    form.position_id = data.position_id
    form.manager_id = data.manager_id
    form.version = data.version
    instruments.value = data.instruments.join(', ')
    bookable.value = !!data.schedule
    if (bookable.value) {
      hours.value = Object.fromEntries(data.schedule.days.map(day => [day.weekday, {
        weekday: day.weekday,
        opens: shortTime(day.opens),
        closes: shortTime(day.closes),
      }]))
    }
  }
  ready.value = true
}))

function values() {
  const subjects = instruments.value.split(',').map(item => item.trim()).filter(Boolean)
  const schedule = bookable.value ? { days: shifts.value.map(shift => ({ ...shift })) } : null
  return { ...form, instruments: subjects, schedule }
}

function toggleDay(weekday, checked) {
  if (checked) hours.value[weekday] = { weekday, opens: '', closes: '' }
  else delete hours.value[weekday]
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
  if (bookable.value && !validSchedule.value) return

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
      Должность
      <ChoiceMenu
        v-model="form.position_id"
        label="Должность"
        :options="options"
        :action="state.can('positions.manage') ? 'Создать должность' : ''"
        @action="createPosition"
      />
    </div>
    <div v-if="form.manager_id !== null" class="field">
      Прямой руководитель
      <ChoiceMenu v-model="form.manager_id" label="Прямой руководитель" :options="managers" />
    </div>
    <label class="inline"><input v-model="bookable" type="checkbox"> Ведёт приём</label>
    <Transition name="fade">
      <div v-if="bookable" class="form">
        <label>Инструменты и типы занятий
          <input v-model="instruments" required placeholder="Гитара, вокал, сольфеджио">
        </label>
        <fieldset class="work-schedule">
          <legend>Рабочее время</legend>
          <p class="muted">Отметьте рабочие дни и укажите время для каждого.</p>
          <div v-for="(label, number) in weekdays" :key="label" class="work-day">
            <label class="inline">
              <input
                type="checkbox"
                :checked="!!hours[number]"
                @change="toggleDay(number, $event.target.checked)"
              >
              {{ label }}
            </label>
            <Transition name="fade">
              <div v-if="hours[number]" class="fields">
                <div class="field booking-picker">
                  Начало
                  <DeadlinePicker
                    mode="time"
                    label="Указать время"
                    :field="label + ': начало'"
                    :time="hours[number].opens"
                    @save="(_, time) => hours[number].opens = time"
                  />
                </div>
                <div class="field booking-picker">
                  Конец
                  <DeadlinePicker
                    mode="time"
                    label="Указать время"
                    :field="label + ': конец'"
                    :time="hours[number].closes"
                    @save="(_, time) => hours[number].closes = time"
                  />
                </div>
                <p
                  v-if="hours[number].opens && hours[number].closes && hours[number].closes <= hours[number].opens"
                  class="alert"
                  role="alert"
                >
                  Конец рабочего дня должен быть позже начала.
                </p>
              </div>
            </Transition>
          </div>
        </fieldset>
      </div>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy || !form.position_id || (bookable && !validSchedule)">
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

.work-day
  display grid
  gap 6px

  .fields
    margin-inline-start 24px

  .alert
    grid-column 1 / -1

  .fade-leave-active
    pointer-events none
</style>
