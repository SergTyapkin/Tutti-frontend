<script setup>
import { subjectColor, subjectSwatch } from './subjectColors.js'
import { openTaskTarget } from '../tasks/openTaskTarget.js'
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { CircleCheck, ChevronLeft, ChevronRight, Plus, Repeat2, UserRound } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { changeDay, formatDay, minutes, shortTime } from '../shared/time.js'
import PersonAvatar from '../shared/PersonAvatar.vue'
import InstrumentMark from './InstrumentMark.vue'
import { instrumentKey, uniqueInstruments } from './instruments.js'
import LessonDetails from './LessonDetails.vue'
import DayPicker from './DayPicker.vue'
import './calendar.styl'

const state = useWorkspace()
const selection = ref(null)
const gridScroll = useTemplateRef('gridScroll')
const movingHeader = ref(false)
let headerDrag
let suppressHeaderClick = false
const localClock = ref('')
function refreshClock() {
  localClock.value = new Intl.DateTimeFormat('en-GB', {
    timeZone: state.session?.timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format()
}
refreshClock()
const clockTimer = setInterval(refreshClock, 60_000)
onBeforeUnmount(() => clearInterval(clockTimer))
const nowPosition = computed(() => {
  const minute = minutes(localClock.value)
  return state.day === state.today && minute >= firstMinute.value && minute < lastMinute.value
    ? heightFor(minute - firstMinute.value)
    : null
})
function hasPassed(item) {
  return state.day < state.today || (state.day === state.today && shortTime(item.end) <= localClock.value)
}
const markerButtons = useTemplateRef('markerButtons')

watch(() => state.focusedTask, id => {
  if (!id) return
  const marker = markerButtons.value?.find(button => button.dataset.task === id)
  if (marker && !marker.matches(':hover')) marker.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}, { flush: 'post' })

onBeforeUnmount(() => state.clearTaskFocus())

const allColumns = computed(() => state.calendar?.availability || [])
const subjects = computed(() => uniqueInstruments(allColumns.value.flatMap(
  column => state.employee(column.employee_id)?.instruments ?? [],
)))
const chosenSubjects = ref([])
const columns = computed(() => {
  const keys = chosenSubjects.value.filter(key => subjects.value.some(name => instrumentKey(name) === key))
  if (!keys.length || subjects.value.length < 2) return allColumns.value
  return allColumns.value.filter(column => state.employee(column.employee_id)?.instruments.some(
    name => keys.includes(instrumentKey(name)),
  ))
})
const appointments = computed(() => state.calendar?.appointments || [])
const datedTasks = computed(() => state.tasks.filter(task => task.due_date === state.day && !task.completed))
const workingPeriods = computed(() => allColumns.value
  .filter(column => !column.on_leave)
  .flatMap(periodsFor),
)
const firstMinute = computed(() => Math.min(...workingPeriods.value.map(period => minutes(period.opens))))
const lastMinute = computed(() => Math.max(...workingPeriods.value.map(period => minutes(period.closes))))
const slots = computed(() => {
  const result = []
  for (let start = firstMinute.value; start < lastMinute.value;) {
    const end = Math.min((Math.floor(start / 60) + 1) * 60, lastMinute.value)
    result.push({ start, end })
    start = end
  }
  return result
})
const dayLabel = computed(() => formatDay(state.day, { weekday: 'long' }))
const timeZoneLabel = computed(() => {
  const formatter = new Intl.DateTimeFormat('ru-RU', {
    timeZone: state.session.timezone,
    timeZoneName: 'shortOffset',
  })
  const noon = new Date(state.day + 'T12:00:00Z')
  return formatter.formatToParts(noon).find(part => part.type === 'timeZoneName')?.value
})

const markers = computed(() => {
  const lanes = columns.value.map(column => column.employee_id)
  const grouped = new Map(lanes.map(id => [id, []]))
  if (!lanes.length) return grouped

  for (const task of datedTasks.value) {
    if (!grouped.has(task.assignee_id) && allColumns.value.some(column => column.employee_id === task.assignee_id)) continue
    const lane = grouped.get(task.assignee_id) || grouped.get(lanes[0])
    const offset = task.due_time ? (minutes(task.due_time) - firstMinute.value) / 60 : 0
    const overlap = lane.filter(item => Math.abs(item.offset - offset) < 0.25).length
    lane.push({ task, offset, overlap })
  }
  return grouped
})

function markerStyle(marker) {
  return {
    top: 'clamp(0px, calc(' + marker.offset + ' * var(--hour) - 10px), 100% - 21px)',
    '--inset': marker.overlap * 23 + 'px',
  }
}

function showTask(task) {
  openTaskTarget(state, task)
}

function move(offset) {
  state.load(changeDay(state.day, offset))
}

function toggleSubject(name) {
  const key = instrumentKey(name)
  chosenSubjects.value = chosenSubjects.value.includes(key)
    ? chosenSubjects.value.filter(item => item !== key)
    : [...chosenSubjects.value, key]
}

function startHeaderDrag(event) {
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  suppressHeaderClick = false
  const grid = gridScroll.value
  if (grid.scrollWidth <= grid.clientWidth) return

  headerDrag = { pointerId: event.pointerId, x: event.clientX, scrollLeft: grid.scrollLeft }
  const target = event.target.closest('.teacher') || event.currentTarget
  target.setPointerCapture(event.pointerId)
}

function moveHeader(event) {
  if (headerDrag?.pointerId !== event.pointerId) return
  const distance = event.clientX - headerDrag.x
  if (!movingHeader.value && Math.abs(distance) < 5) return

  movingHeader.value = true
  suppressHeaderClick = true
  gridScroll.value.scrollLeft = headerDrag.scrollLeft - distance
}

function stopHeaderDrag(event) {
  if (headerDrag?.pointerId !== event.pointerId) return
  headerDrag = null
  movingHeader.value = false
}

function openTeacher(event, employeeId) {
  if (suppressHeaderClick && event.detail) return
  state.open('employee', state.employee(employeeId))
}

function rangeStyle(start, end) {
  const starts = Math.max(firstMinute.value, minutes(start))
  const ends = Math.min(lastMinute.value, minutes(end))
  return {
    top: `calc(${heightFor(starts - firstMinute.value)} + 3px)`,
    height: `max(18px, calc(${heightFor(ends - starts)} - 6px))`,
  }
}

function heightFor(duration) {
  return `calc(${duration / 60} * var(--hour))`
}

function clock(minute) {
  return [Math.floor(minute / 60), minute % 60].map(value => String(value).padStart(2, '0')).join(':')
}

function bookingsFor(employeeId) {
  return appointments.value.filter(item => item.employee_id === employeeId
    && minutes(item.start) < lastMinute.value && minutes(item.end) > firstMinute.value)
}

function periodsFor(column) {
  return column.periods ?? (column.opens ? [column] : [])
}

function openSlotFor(column, slot) {
  if (column.on_leave) return false
  let end = slot.start
  for (const period of periodsFor(column)) {
    if (minutes(period.opens) > end) break
    end = Math.max(end, minutes(period.closes))
    if (end >= slot.end) return true
  }
  return false
}

function begin(event, column, index) {
  if (event.button !== 0 || !openSlotFor(column, slots.value[index])) return
  const button = event.currentTarget
  button.setPointerCapture(event.pointerId)
  selection.value = {
    employeeId: column.employee_id,
    first: index,
    last: index,
  }
}

function drag(event, column) {
  const range = selection.value
  if (!range) return
  const lane = event.currentTarget.parentElement
  const box = lane.getBoundingClientRect()
  const span = lastMinute.value - firstMinute.value
  const minute = firstMinute.value + (event.clientY - box.top) / box.height * span
  const index = slots.value.findIndex(slot => minute >= slot.start && minute < slot.end)
  if (index < 0) return
  const first = Math.min(range.first, index)
  const last = Math.max(range.first, index)
  if (slots.value.slice(first, last + 1).every(slot => openSlotFor(column, slot))) range.last = index
}

function finish() {
  const range = selection.value
  selection.value = null
  if (!range) return
  openSlot(range.employeeId, range.first, range.last)
}

function openSlot(employeeId, first, last = first) {
  if (!state.can('calendar.write')) return
  const start = clock(slots.value[Math.min(first, last)].start)
  const end = clock(slots.value[Math.max(first, last)].end)
  state.open('booking', { employee_id: employeeId, day: state.day, start, end, fromGrid: true })
}

function participantNames(item) {
  return item.client_ids.map(id => state.client(id)?.name).filter(Boolean)
}

function selected(column, index) {
  const range = selection.value
  return range?.employeeId === column.employee_id &&
    index >= Math.min(range.first, range.last) && index <= Math.max(range.first, range.last)
}
</script>

<template>
  <section class="calendar">
    <header class="day-toolbar">
      <div class="day-buttons">
        <button class="today" @click="state.load(state.today)">Сегодня</button>
        <button class="icon" aria-label="Предыдущий день" @click="move(-1)"><ChevronLeft /></button>
        <button class="icon" aria-label="Следующий день" @click="move(1)"><ChevronRight /></button>
      </div>
      <DayPicker />
      <span class="weekday">{{ dayLabel }}</span>
      <div class="calendar-actions">
        <div
          v-if="subjects.length > 1"
          class="subject-filters"
          role="group"
          aria-label="Предметы преподавания"
        >
          <button
            v-for="name in subjects"
            :key="instrumentKey(name)"
            type="button"
            :aria-label="name"
            :aria-pressed="chosenSubjects.includes(instrumentKey(name))"
            @click="toggleSubject(name)"
          >
            <InstrumentMark :name="name" />
          </button>
        </div>
        <button v-if="state.can('calendar.write')" class="primary new-booking" @click="state.open('booking')">
          <Plus /> <span>Запись</span>
        </button>
      </div>
    </header>

    <div v-if="columns.length" ref="gridScroll" class="grid-scroll">
      <div :key="state.day" class="day-grid" :style="{ '--columns': columns.length }">
        <div class="time-head" :title="state.session.timezone">{{ timeZoneLabel }}</div>
        <div
          class="teacher-head"
          :class="{ 'is-dragging': movingHeader }"
          @pointerdown="startHeaderDrag"
          @pointermove="moveHeader"
          @pointerup="stopHeaderDrag"
          @pointercancel="stopHeaderDrag"
          @lostpointercapture="stopHeaderDrag"
        >
          <button
            v-for="column in columns"
            :key="column.employee_id"
            type="button"
            class="teacher"
            :aria-label="state.employee(column.employee_id).name + (column.on_leave ? ', в отпуске' : '')"
            @click="openTeacher($event, column.employee_id)"
          >
            <PersonAvatar :name="state.employee(column.employee_id).name" />
            <span>
              {{ state.employee(column.employee_id).name }}
              <small v-if="column.on_leave" class="teacher-leave">Отпуск</small>
              <small v-else class="teacher-instruments">
                <InstrumentMark v-for="name in state.employee(column.employee_id).instruments" :key="name" :name="name" />
              </small>
            </span>
          </button>
        </div>

        <div v-if="slots.length" class="time-axis">
          <span v-if="nowPosition" class="now-clock" :style="{ top: nowPosition }">{{ localClock }}</span>
          <div v-for="slot in slots" :key="slot.start" :style="{ height: heightFor(slot.end - slot.start) }">
            <span>{{ clock(slot.start) }}</span>
          </div>
          <span class="time-axis-end">{{ clock(lastMinute) }}</span>
        </div>
        <div
          v-for="(column, index) in slots.length ? columns : []"
          :key="column.employee_id"
          class="lane"
        >
          <button
            v-for="(slot, slotIndex) in slots"
            :key="slot.start"
            class="hour"
            :style="{ height: heightFor(slot.end - slot.start) }"
            :aria-label="state.employee(column.employee_id).name + ', ' + clock(slot.start)"
            :disabled="!openSlotFor(column, slot) || !state.can('calendar.write')"
            :class="{ selected: selected(column, slotIndex), closed: !openSlotFor(column, slot) }"
            @pointerdown="begin($event, column, slotIndex)"
            @pointermove="drag($event, column)"
            @pointerup="finish"
            @pointercancel="selection = null"
            @click="$event.detail === 0 && openSlot(column.employee_id, slotIndex)"
          >
            <Plus :size="17" />
          </button>

          <button
            v-for="item in bookingsFor(column.employee_id)"
            :key="item.id"
            class="lesson"
            :data-kind="item.kind"
            :class="{
              short: minutes(item.end) - minutes(item.start) < 50,
              passed: hasPassed(item),
              'trial-lesson': item.kind === 'lesson' && item.trial,
              'attendance-pending': hasPassed(item) && item.attendance_pending,
            }"
            :style="{
              ...rangeStyle(item.start, item.end),
              '--subject-color': subjectSwatch(subjectColor(item.instrument, state.subjects)),
            }"
            :disabled="!state.can('calendar.write')"
            :title="[participantNames(item).join(', '), item.subject, hasPassed(item) && item.attendance_pending && 'Отметить посещаемость'].filter(Boolean).join(' · ')"
            @click="state.open('booking', { ...item, finished: hasPassed(item) })"
          >
            <span class="lesson-time">
              <InstrumentMark v-if="item.instrument" :name="item.instrument" />
              <span>{{ shortTime(item.start) }} – {{ shortTime(item.end) }}</span>
              <Repeat2 v-if="item.series_id" :size="13" aria-label="Занятие серии" />
              <span v-if="item.client_ids.length" class="seats">
                <UserRound :size="12" />{{ item.client_ids.length }}/{{ item.capacity ?? column.capacity }}
              </span>
            </span>
            <LessonDetails :clients="participantNames(item)" :title="item.subject" :instrument="item.instrument || ''" />
          </button>
          <div v-if="nowPosition" class="now-line" :style="{ top: nowPosition }" />

          <button
            v-for="marker in markers.get(column.employee_id)"
            :key="marker.task.id"
            ref="markerButtons"
            class="task-marker"
            :data-task="marker.task.id"
            :class="{ 'is-linked': state.focusedTask === marker.task.id, reverse: index === columns.length - 1 }"
            :style="markerStyle(marker)"
            :aria-label="'Задача ' + marker.task.title"
            :title="[shortTime(marker.task.due_time), marker.task.title].filter(Boolean).join(' · ')"
            @mouseenter="state.focusTask(marker.task)"
            @mouseleave="state.focusTask(null)"
            @focus="state.focusTask(marker.task)"
            @blur="state.focusTask(null)"
            @click="showTask(marker.task)"
          >
            <CircleCheck :size="19" />
          </button>
        </div>
        <p v-if="!slots.length" class="empty calendar-empty">В этот день педагоги не работают</p>
      </div>
    </div>
    <p v-else-if="!state.error" class="empty">{{ state.pending ? 'Загрузка календаря…' : 'Нет сотрудников, ведущих приём' }}</p>
  </section>
</template>
