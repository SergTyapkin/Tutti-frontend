<script setup>
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { CircleCheck, ChevronLeft, ChevronRight, Plus, Repeat2, UserRound } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { changeDay, clockAt, formatDay, hourRange, minutes, shortTime } from '../shared/time.js'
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
  const hour = minutes(localClock.value) / 60
  return state.day === state.today && hour >= firstHour && hour < lastHour
    ? 'calc(' + (hour - firstHour) + ' * var(--hour))'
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
const firstHour = 8
const lastHour = 23
const hours = Array.from({ length: lastHour - firstHour }, (_, index) => index + firstHour)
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
    const offset = task.due_time ? minutes(task.due_time) / 60 - firstHour : 0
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
  state.open('task', task)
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
  const starts = Math.max(firstHour, minutes(start) / 60)
  const ends = Math.min(lastHour, minutes(end) / 60)
  const offset = starts - firstHour
  const duration = ends - starts
  return {
    top: 'calc(' + offset + ' * var(--hour) + 3px)',
    height: 'max(18px, calc(' + duration + ' * var(--hour) - 6px))',
  }
}

function bookingsFor(employeeId) {
  return appointments.value.filter(item => item.employee_id === employeeId
    && minutes(item.start) < lastHour * 60 && minutes(item.end) > firstHour * 60)
}

function openHour(column, hour) {
  if (column.on_leave) return false
  const periods = column.periods ?? (column.opens ? [column] : [])
  let end = hour * 60
  for (const period of periods) {
    if (minutes(period.opens) > end) break
    end = Math.max(end, minutes(period.closes))
    if (end >= (hour + 1) * 60) return true
  }
  return false
}

function begin(event, column, hour) {
  if (event.button !== 0 || !openHour(column, hour)) return
  const button = event.currentTarget
  button.setPointerCapture(event.pointerId)
  selection.value = {
    employeeId: column.employee_id,
    origin: event.clientY,
    height: button.offsetHeight,
    first: hour,
    last: hour,
  }
}

function drag(event, column) {
  const range = selection.value
  if (!range) return
  const offset = Math.round((event.clientY - range.origin) / range.height)
  const hour = range.first + offset
  const first = Math.min(range.first, hour)
  const last = Math.max(range.first, hour)
  if (first < firstHour || last >= lastHour) return
  for (let item = first; item <= last; item++) {
    if (!openHour(column, item)) return
  }
  range.last = hour
}

function finish() {
  const range = selection.value
  selection.value = null
  if (!range) return
  openSlot(range.employeeId, range.first, range.last)
}

function openSlot(employeeId, first, last = first) {
  const interval = hourRange(first, last)
  if (state.can('calendar.write')) {
    state.open('booking', { employee_id: employeeId, day: state.day, ...interval, fromGrid: true })
  }
}

function participantNames(item) {
  return item.client_ids.map(id => state.client(id)?.name).filter(Boolean)
}

function selected(column, hour) {
  const range = selection.value
  return range?.employeeId === column.employee_id &&
    hour >= Math.min(range.first, range.last) && hour <= Math.max(range.first, range.last)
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

        <div class="time-axis">
          <span v-if="nowPosition" class="now-clock" :style="{ top: nowPosition }">{{ localClock }}</span>
          <div v-for="hour in hours" :key="hour">{{ clockAt(hour) }}</div>
          <span class="time-axis-end">{{ clockAt(lastHour) }}</span>
        </div>
        <div
          v-for="(column, index) in columns"
          :key="column.employee_id"
          class="lane"
          :data-color="index % 4"
        >
          <button
            v-for="hour in hours"
            :key="hour"
            class="hour"
            :aria-label="state.employee(column.employee_id).name + ', ' + clockAt(hour)"
            :disabled="!openHour(column, hour) || !state.can('calendar.write')"
            :class="{ selected: selected(column, hour), closed: !openHour(column, hour) }"
            @pointerdown="begin($event, column, hour)"
            @pointermove="drag($event, column)"
            @pointerup="finish"
            @pointercancel="selection = null"
            @click="$event.detail === 0 && openSlot(column.employee_id, hour)"
          >
            <Plus :size="17" />
          </button>

          <button
            v-for="item in bookingsFor(column.employee_id)"
            :key="item.id"
            class="lesson"
            :data-kind="item.kind"
            :class="{ short: minutes(item.end) - minutes(item.start) < 50, passed: hasPassed(item) }"
            :style="rangeStyle(item.start, item.end)"
            :disabled="!state.can('calendar.write')"
            :title="[participantNames(item).join(', '), item.subject].filter(Boolean).join(' · ')"
            @click="state.open('booking', item)"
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
      </div>
    </div>
    <p v-else-if="!state.error" class="empty">{{ state.pending ? 'Загрузка календаря…' : 'Нет сотрудников, ведущих приём' }}</p>
  </section>
</template>
