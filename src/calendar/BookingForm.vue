<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { ChevronDown, Trash2, Plus, UserRound, X } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { changeDay, formatDay, shortTime } from '../shared/time.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import InstrumentMark from './InstrumentMark.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import RecurrenceFields from './RecurrenceFields.vue'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const original = state.modal.data
const kinds = [
  { value: 'lesson', label: 'Занятие' },
  { value: 'break', label: 'Перерыв' },
  { value: 'other', label: 'Другое' },
]
const teachers = computed(() => state.employees
  .filter(person => person.bookable && person.active)
  .map(person => ({ value: person.id, label: person.name })),
)
const form = reactive({
  employee_id: original.employee_id || teachers.value[0]?.value || '',
  day: original.day || state.day,
  start: shortTime(original.start) || '10:00',
  end: shortTime(original.end) || '11:00',
  kind: original.kind || 'lesson',
  instrument: original.instrument || '',
  subject: original.subject || '',
  client_ids: [...(original.client_ids || [])],
  capacity: original.capacity ?? '',
})
const teacher = computed(() => state.employee(form.employee_id))
const instruments = computed(() => (teacher.value?.instruments || []).map(label => ({ label, value: label })))
const isLesson = computed(() => form.kind === 'lesson')
const defaultTitle = computed(() => {
  if (isLesson.value && form.instrument) return form.instrument
  return kinds.find(item => item.value === form.kind).label
})
const inherited = computed(() => teacher.value?.capacity ?? state.session.default_capacity)
const effective = computed(() => form.capacity === '' ? inherited.value : Number(form.capacity))
const invalidLesson = computed(() => isLesson.value && (
  !form.client_ids.length || form.client_ids.length > effective.value || (instruments.value.length > 1 && !form.instrument)
))
const search = ref('')
const repeating = ref(Boolean(original.repeating))
function firstWeekday(day) {
  return (new Date(day + 'T12:00Z').getUTCDay() + 6) % 7
}

const recurrence = ref(original.recurrence || {
  unit: 'weeks',
  interval: 1,
  weekdays: [firstWeekday(form.day)],
  last_day: changeDay(form.day, 28),
})
const creatingSeries = computed(() => !original.id && isLesson.value && repeating.value)
const advanced = ref(false)
const confirmCancel = ref(false)
const filtered = computed(() => state.clients.filter(person =>
  person.name.toLowerCase().includes(search.value.trim().toLowerCase()),
))

watch(instruments, options => {
  if (!options.some(option => option.value === form.instrument)) {
    form.instrument = options.length === 1 ? options[0].value : ''
  }
}, { immediate: true })

watch(defaultTitle, (_, previous) => {
  if (form.subject === previous) form.subject = ''
})

watch(() => form.day, (day, previous) => {
  const { weekdays, last_day: lastDay } = recurrence.value
  if (weekdays.length === 1 && weekdays[0] === firstWeekday(previous)) {
    recurrence.value.weekdays = [firstWeekday(day)]
  }
  if (lastDay === changeDay(previous, 28)) recurrence.value.last_day = changeDay(day, 28)
})

function save() {
  submit(async () => {
    const body = {
      employee_id: form.employee_id,
      day: form.day,
      start: form.start,
      end: form.end,
      kind: form.kind,
      subject: form.subject.trim() || defaultTitle.value,
      instrument: isLesson.value && form.instrument ? form.instrument : null,
      client_ids: isLesson.value ? form.client_ids : [],
      capacity: isLesson.value && form.capacity !== '' ? Number(form.capacity) : null,
    }
    if (creatingSeries.value) {
      await state.request('/appointment-series', {
        method: 'POST', body: { booking: body, recurrence: recurrence.value },
      })
    } else {
      const path = original.id ? '/appointments/' + original.id : '/appointments'
      if (original.id) body.version = original.version
      await state.request(path, { method: original.id ? 'PUT' : 'POST', body })
    }
    await finish()
  })
}

async function finish() {
  if (original.returnTo) {
    state.open(original.returnTo.type, original.returnTo.data)
    await state.load(form.day)
    return
  }
  await state.navigate('/')
  await state.load(form.day)
}

function remove() {
  submit(async () => {
    await state.request('/appointments/' + original.id + '?version=' + original.version, { method: 'DELETE' })
    await finish()
  })
}

function close() {
  if (original.returnTo) state.open(original.returnTo.type, original.returnTo.data)
  else state.close()
}

function createClient() {
  state.open('client', { booking: { ...original, ...form, repeating: repeating.value, recurrence: recurrence.value } })
}
</script>

<template>
  <form class="form booking-form" @submit.prevent="save">
    <header class="booking-header">
      <h2 id="modal-heading">
        {{ original.id ? 'Изменить запись' : 'Новая запись' }} —
        <ChoiceMenu
          v-model="form.kind"
          label="Тип записи"
          :options="kinds"
          compact
        />
      </h2>
      <button
        type="button"
        class="icon"
        aria-label="Закрыть окно"
        @click="close"
      >
        <X />
      </button>
    </header>
    <div v-if="original.series_id" class="field">
      <p class="muted">
        Изменения касаются этого занятия.
        <template v-if="original.original_day !== form.day">
          Исходная дата — {{ formatDay(original.original_day) }}.
        </template>
      </p>
      <button type="button" class="link" @click="state.open('series', { id: original.series_id })">
        Посмотреть всю серию
      </button>
    </div>

    <div v-if="!original.fromGrid" class="field">
      Педагог
      <ChoiceMenu v-model="form.employee_id" label="Педагог" :options="teachers" />
      <p v-if="!teachers.length" class="muted">Нет сотрудников, ведущих приём</p>
    </div>
    <div class="fields" :class="{ 'date-fields': !original.fromGrid }">
      <div v-if="!original.fromGrid" class="field booking-picker">
        Дата
        <DeadlinePicker
          mode="date"
          field="Дата"
          :date="form.day"
          @save="form.day = $event"
        />
      </div>
      <div class="field booking-picker">
        Начало
        <DeadlinePicker
          mode="time"
          field="Начало"
          :time="form.start"
          @save="(_, time) => form.start = time"
        />
      </div>
      <div class="field booking-picker">
        Конец
        <DeadlinePicker
          mode="time"
          field="Конец"
          :time="form.end"
          @save="(_, time) => form.end = time"
        />
      </div>
    </div>

    <fieldset v-if="isLesson && instruments.length" class="instrument-field">
      <legend>Предмет</legend>
      <div class="instrument-options">
        <label v-for="item in instruments" :key="item.value" class="instrument-option">
          <input
            v-model="form.instrument"
            type="radio"
            name="instrument"
            :value="item.value"
          >
          <InstrumentMark :name="item.label" icon-only aria-hidden="true" />
          <span>{{ item.label }}</span>
        </label>
      </div>
    </fieldset>
    <label v-if="!isLesson">Название
      <input v-model="form.subject" maxlength="120" :placeholder="defaultTitle">
    </label>
    <fieldset v-if="isLesson" class="participants">
      <legend>Клиенты · {{ form.client_ids.length }} из {{ effective }}</legend>
      <input
        v-model="search"
        type="search"
        placeholder="Найти клиента"
        aria-label="Найти клиента"
      >
      <div class="participant-list">
        <label v-for="person in filtered" :key="person.id">
          <input
            v-model="form.client_ids"
            type="checkbox"
            :value="person.id"
            :disabled="form.client_ids.length >= effective && !form.client_ids.includes(person.id)"
          >
          {{ person.name }}
        </label>
        <p v-if="!filtered.length" class="muted">Клиентов не найдено</p>
      </div>
      <button
        v-if="state.can('clients.write')"
        type="button"
        class="link"
        :disabled="form.client_ids.length >= effective"
        @click="createClient"
      >
        <Plus :size="16" /> Создать клиента
      </button>
    </fieldset>

    <template v-if="isLesson && !original.id">
      <label class="inline"><input v-model="repeating" type="checkbox"> Повторять занятие</label>
      <Transition name="fade">
        <RecurrenceFields v-if="repeating" v-model="recurrence" />
      </Transition>
    </template>

    <section v-if="isLesson" class="advanced">
      <button type="button" :aria-expanded="advanced" @click="advanced = !advanced">
        Дополнительно <ChevronDown :size="16" />
      </button>
      <Transition name="fade">
        <div v-if="advanced" class="form">
          <label>Название занятия
            <input v-model="form.subject" maxlength="120" :placeholder="defaultTitle">
          </label>
          <div class="capacity-field">
            <label>Лимит на это занятие
              <input
                v-model="form.capacity"
                type="number"
                min="1"
                step="1"
                max="2147483647"
                :placeholder="'По умолчанию · ' + inherited"
              >
            </label>
            <button
              type="button"
              class="secondary"
              :aria-pressed="form.capacity === 1"
              @click="form.capacity = form.capacity === 1 ? '' : 1"
            >
              <UserRound :size="16" /> Индивидуальное
            </button>
          </div>
        </div>
      </Transition>
    </section>
    <p v-if="isLesson && form.client_ids.length > effective" role="alert" class="alert">Участников больше лимита. Измените лимит или состав занятия.</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div v-if="confirmCancel" class="actions">
      {{ original.series_id ? 'Отменить только это занятие?' : 'Отменить запись?' }}
      <button type="button" class="secondary" @click="confirmCancel = false">Нет</button>
      <button
        type="button"
        class="danger"
        :disabled="busy"
        @click="remove"
      >
        Да, отменить
      </button>
    </div>
    <div v-else class="actions">
      <button
        v-if="original.id"
        type="button"
        class="icon delete"
        title="Отменить запись"
        aria-label="Отменить запись"
        @click="confirmCancel = true"
      >
        <Trash2 />
      </button>
      <button type="button" class="secondary" @click="close">{{ original.returnTo ? 'Назад' : 'Закрыть' }}</button>
      <button class="primary" :disabled="busy || !teacher || invalidLesson">
        {{ original.id ? 'Сохранить' : creatingSeries ? 'Создать серию' : isLesson ? 'Записать' : 'Добавить' }}
      </button>
    </div>
  </form>
</template>
