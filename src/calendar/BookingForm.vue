<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ChevronDown, Trash2, Plus, UserRound, X } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { changeDay, formatDay, shortTime } from '../shared/time.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import InstrumentMark from './InstrumentMark.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import RecurrenceFields from './RecurrenceFields.vue'
import AttendancePanel from './AttendancePanel.vue'
import LessonReviews from './LessonReviews.vue'
import { groupLabel } from '../directory/clientGroups.js'
import { moneyInput, parseMoney } from '../shared/money.js'
import { MAX_OCCURRENCES, MAX_SERIES_DAYS, recurrenceDates, weekday } from './recurrence.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const original = state.modal.data
const modalKey = state.modal.key
const bookingVersion = ref(original.version)
const attendancePending = ref(original.attendance_pending)
const attendanceSaving = ref(false)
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
  trial: original.trial ?? false,
  instrument: original.instrument || '',
  subject: original.subject || '',
  client_ids: [...(original.client_ids || [])],
  capacity: original.capacity ?? '',
})
const teacher = computed(() => state.employee(form.employee_id))
const instruments = computed(() => (teacher.value?.instruments || []).map(label => ({ label, value: label })))
const isLesson = computed(() => form.kind === 'lesson')
const finishedLesson = original.kind === 'lesson' && original.finished
const editingHistory = ref(false)
const priceText = reactive(Object.fromEntries(
  Object.entries(original.prices || {}).map(([id, value]) => [id, moneyInput(value)]),
))
const canPrice = computed(() => state.can('prices.manage'))
const invalidPrice = computed(() => canPrice.value && form.client_ids.some(id =>
  priceText[id]?.trim() && parseMoney(priceText[id]) === null,
))
const insufficient = ref(null)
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
const recurrence = ref({
  unit: original.recurrence?.unit ?? 'weeks',
  interval: original.recurrence?.interval ?? 1,
  weekdays: [...(original.recurrence?.weekdays ?? [weekday(form.day)])],
  last_day: original.recurrence?.last_day ?? '',
})
watch([form, priceText, recurrence, repeating], () => { insufficient.value = null }, { deep: true })
const seriesCount = ref(original.seriesCount ?? 4)
const seriesEndField = ref(original.seriesEndField ?? 'count')
const dates = computed(() => recurrenceDates(form.day, recurrence.value))
const maxSeriesDay = computed(() => changeDay(form.day, MAX_SERIES_DAYS))
const creatingSeries = computed(() => !original.id && isLesson.value && repeating.value)
const seriesError = computed(() => {
  if (!creatingSeries.value) return ''
  const { unit, interval, weekdays, last_day: lastDay } = recurrence.value
  if (!Number.isInteger(interval) || interval < 1 || interval > 52) {
    return 'Укажите интервал от 1 до 52.'
  }
  if (unit === 'weeks' && !weekdays.includes(weekday(form.day))) {
    return 'Отметьте день недели первого занятия.'
  }
  if (!Number.isInteger(seriesCount.value) || seriesCount.value < 2 || seriesCount.value > MAX_OCCURRENCES) {
    return 'В серии должно быть от 2 до 100 занятий.'
  }
  if (!lastDay || lastDay > maxSeriesDay.value) {
    return 'Конец серии должен быть в пределах 366 дней от первого занятия.'
  }
  return ''
})
const advanced = ref(repeating.value)
const confirmCancel = ref(false)
const seriesScope = ref('single')
const groups = ref([])
const chosenGroup = ref('')
const groupOptions = computed(() => groups.value.map(item => ({
  value: item.id,
  label: groupLabel(item, state.client),
})))
onMounted(() => {
  if (state.can('clients.read')) {
    submit(async () => { groups.value = await state.request('/client-groups') })
  }
})

function addGroup(id) {
  const group = groups.value.find(item => item.id === id)
  if (group) form.client_ids = [...new Set([...form.client_ids, ...group.clients])]
  chosenGroup.value = ''
}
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
  const { weekdays } = recurrence.value
  if (weekdays.length === 1 && weekdays[0] === weekday(previous)) {
    recurrence.value.weekdays = [weekday(day)]
  }
})

function updateSeriesEnd() {
  if (seriesEndField.value === 'date') {
    seriesCount.value = dates.value.filter(day => day <= recurrence.value.last_day).length
  } else {
    recurrence.value.last_day = dates.value[seriesCount.value - 1] ?? ''
  }
}

function setSeriesCount(value) {
  seriesEndField.value = 'count'
  seriesCount.value = value
  updateSeriesEnd()
}

function setSeriesLastDay(day) {
  seriesEndField.value = 'date'
  recurrence.value.last_day = day
  updateSeriesEnd()
}

watch(dates, updateSeriesEnd, { immediate: true })

function save(confirmInsufficient = false) {
  if (seriesError.value || invalidPrice.value) return

  submit(async () => {
    const body = {
      employee_id: form.employee_id,
      day: form.day,
      start: form.start,
      end: form.end,
      kind: form.kind,
      trial: isLesson.value && form.trial,
      subject: form.subject.trim() || defaultTitle.value,
      instrument: isLesson.value && form.instrument ? form.instrument : null,
      client_ids: isLesson.value ? form.client_ids : [],
      capacity: isLesson.value && form.capacity !== '' ? Number(form.capacity) : null,
    }
    if (isLesson.value && canPrice.value) {
      body.prices = Object.fromEntries(form.client_ids.filter(id => priceText[id]?.trim()).map(
        id => [id, parseMoney(priceText[id])],
      ))
    }
    if (confirmInsufficient) body.confirm_insufficient = true
    try {
      if (creatingSeries.value) {
        await state.request('/appointment-series', {
          method: 'POST', body: { booking: body, recurrence: recurrence.value },
        })
      } else if (original.series_id && seriesScope.value !== 'single') {
        await state.request('/appointment-series/' + original.series_id, {
          method: 'PUT',
          body: { occurrence_id: original.id, version: bookingVersion.value, scope: seriesScope.value, booking: body },
        })
      } else {
        const path = original.id ? '/appointments/' + original.id : '/appointments'
        if (original.id) body.version = bookingVersion.value
        await state.request(path, { method: original.id ? 'PUT' : 'POST', body })
      }
    } catch (reason) {
      if (reason.detail?.code !== 'insufficient_balance') throw reason
      insufficient.value = reason.detail.clients
      return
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
    if (original.series_id && seriesScope.value !== 'single') {
      await state.request('/appointment-series/' + original.series_id + '/cancel', {
        method: 'POST',
        body: { occurrence_id: original.id, version: bookingVersion.value, scope: seriesScope.value },
      })
    } else {
      await state.request('/appointments/' + original.id + '?version=' + bookingVersion.value, { method: 'DELETE' })
    }
    await finish()
  })
}

function setTrial(value) {
  submit(async () => {
    const updated = await state.request('/appointments/' + original.id + '/trial', {
      method: 'PUT', body: { value, version: bookingVersion.value },
    })
    if (state.modal?.key === modalKey) {
      state.open('booking', {
        ...original,
        ...updated,
        attendance_pending: attendancePending.value,
        prices: Object.fromEntries(Object.entries(priceText).map(([id, value]) => [id, parseMoney(value)])),
      })
    }
    await state.load(form.day)
  })
}

function updateAttendance({ previousVersion, version, mark, pending }) {
  const entry = state.calendar?.appointments.find(item => item.id === original.id)
  if (entry && entry.version <= version) {
    entry.attendance_pending = pending
    entry.version = version
    if (mark.price !== undefined) entry.prices[mark.client_id] = mark.price
  }
  if (state.modal?.key !== modalKey) return
  if (bookingVersion.value === previousVersion) bookingVersion.value = version
  attendancePending.value = pending
  if (mark.price !== undefined) priceText[mark.client_id] = moneyInput(mark.price)
}

function completeAttendance() {
  if (state.modal?.key === modalKey) close()
}

function close() {
  if (original.returnTo) state.open(original.returnTo.type, original.returnTo.data)
  else state.close()
}

function createClient() {
  state.open('client', {
    booking: {
      ...original,
      ...form,
      repeating: repeating.value,
      recurrence: recurrence.value,
      seriesCount: seriesCount.value,
      seriesEndField: seriesEndField.value,
    },
  })
}
</script>

<template>
  <form class="form booking-form" @submit.prevent="save()">
    <header class="booking-header">
      <div class="booking-title">
        <h2 id="modal-heading">
          <template v-if="finishedLesson">{{ original.subject || 'Занятие' }}</template>
          <template v-else>
            {{ original.id ? 'Запись' : 'Новая запись' }} —
            <ChoiceMenu
              v-model="form.kind"
              label="Тип записи"
              :options="kinds"
              compact
            />
          </template>
        </h2>
        <ActionIcon
          v-if="finishedLesson && !editingHistory"
          label="Изменить занятие"
          :disabled="busy || attendanceSaving"
          @click="editingHistory = true"
        />
      </div>
      <button
        type="button"
        class="icon"
        aria-label="Закрыть окно"
        @click="close"
      >
        <X />
      </button>
    </header>
    <template v-if="finishedLesson && !editingHistory">
      <AttendancePanel
        :booking="original"
        @saving="attendanceSaving = $event"
        @saved="updateAttendance"
        @completed="completeAttendance"
      />
      <label class="inline">
        <input
          type="checkbox"
          :checked="original.trial"
          :disabled="busy || attendanceSaving"
          @change="setTrial($event.target.checked)"
        >
        <span class="trial-label">Пробное занятие</span>
      </label>
      <p>{{ formatDay(original.day || state.day) }}, {{ shortTime(original.start) }}–{{ shortTime(original.end) }}</p>
      <button
        v-if="original.series_id"
        type="button"
        class="link"
        @click="state.open('series', { id: original.series_id })"
      >
        Посмотреть всю серию
      </button>
      <LessonReviews
        v-if="original.employee_id === state.session.employee.id || state.can('team.manage')"
        :booking-id="original.id"
      />
    </template>
    <template v-else>
      <div v-if="original.series_id && !finishedLesson" class="field">
        <ChoiceMenu
          v-model="seriesScope"
          label="Применить изменения"
          :options="[
            { value: 'single', label: 'Только это занятие' },
            { value: 'following', label: 'Это и следующие' },
            { value: 'all', label: 'Все предстоящие занятия' },
          ]"
        />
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

      <label v-if="isLesson" class="inline">
        <input v-model="form.trial" type="checkbox">
        <span class="trial-label">Пробное занятие</span>
      </label>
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
        <legend>Ученики · {{ form.client_ids.length }} из {{ effective }}</legend>
        <ChoiceMenu
          v-if="groupOptions.length"
          :model-value="chosenGroup"
          label="Добавить группу"
          placeholder="Выберите группу"
          :options="groupOptions"
          @update:model-value="addGroup"
        />
        <input
          v-model="search"
          type="search"
          placeholder="Найти ученика"
          aria-label="Найти ученика"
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
          <p v-if="!filtered.length" class="muted">Учеников не найдено</p>
        </div>
        <button
          v-if="state.can('clients.write')"
          type="button"
          class="link"
          :disabled="form.client_ids.length >= effective"
          @click="createClient"
        >
          <Plus :size="16" /> ученик
        </button>
      </fieldset>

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
            <template v-if="canPrice && form.client_ids.length">
              <label v-for="id in form.client_ids" :key="id">
                Стоимость занятия · {{ state.client(id)?.name }}
                <input v-model="priceText[id]" inputmode="decimal" placeholder="По тарифу ученика">
              </label>
              <p v-if="invalidPrice" class="alert" role="alert">Проверьте стоимость занятия.</p>
            </template>
            <template v-if="!original.id">
              <label class="inline"><input v-model="repeating" type="checkbox"> Повторять занятие</label>
              <Transition name="fade">
                <RecurrenceFields
                  v-if="repeating"
                  v-model="recurrence"
                  :count="seriesCount"
                  :error="seriesError"
                  :first-day="form.day"
                  :max-day="maxSeriesDay"
                  @count="setSeriesCount"
                  @last-day="setSeriesLastDay"
                />
              </Transition>
            </template>
          </div>
        </Transition>
      </section>
      <p v-if="isLesson && form.client_ids.length > effective" role="alert" class="alert">Участников больше лимита. Измените лимит или состав занятия.</p>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <section v-if="insufficient" class="form alert" role="alert">
        <p>Не хватает средств на балансе. {{ insufficient.join(', ') }}.</p>
        <div class="actions">
          <button type="button" class="secondary" @click="insufficient = null">Продолжить редактирование</button>
          <button
            type="button"
            class="primary"
            :disabled="busy"
            @click="save(true)"
          >
            {{ creatingSeries ? 'Всё равно создать серию' : 'Всё равно создать запись' }}
          </button>
        </div>
      </section>
      <div v-else-if="confirmCancel" class="actions">
        {{ {
          single: 'Отменить эту запись?',
          following: 'Отменить это и следующие занятия серии?',
          all: 'Отменить все предстоящие занятия серии?',
        }[seriesScope] }}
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
        <button class="primary" :disabled="busy || !teacher || invalidLesson || !!seriesError || invalidPrice">
          {{ original.id ? 'Сохранить' : creatingSeries ? '+ серия' : '+ запись' }}
        </button>
      </div>
    </template>
  </form>
</template>
