<script setup>
import { computed, ref } from 'vue'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, ListChecks, UserRound } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { changeDay, clockAt, formatDay, hourRange, minutes, shortTime } from '../shared/time.js'
import PersonAvatar from '../shared/PersonAvatar.vue'
import './calendar.styl'

const state = useWorkspace()
const selection = ref(null)
const columns = computed(() => state.calendar?.availability || [])
const appointments = computed(() => state.calendar?.appointments || [])
const datedTasks = computed(() => state.tasks.filter(task => task.due_date === state.day && !task.completed))
const shifts = computed(() => columns.value.filter(item => item.opens && item.closes))
const firstHour = computed(() => {
  const starts = shifts.value.map(item => Math.floor(minutes(item.opens) / 60))
  return Math.min(9, ...starts)
})
const lastHour = computed(() => {
  const ends = shifts.value.map(item => Math.ceil(minutes(item.closes) / 60))
  return Math.max(20, ...ends)
})
const hours = computed(() => Array.from({ length: lastHour.value - firstHour.value }, (_, index) => index + firstHour.value))
const dayLabel = computed(() => formatDay(state.day, { weekday: 'long' }))
const timeZoneLabel = computed(() => {
  const formatter = new Intl.DateTimeFormat('ru-RU', {
    timeZone: state.session.timezone,
    timeZoneName: 'shortOffset',
  })
  const noon = new Date(state.day + 'T12:00:00Z')
  return formatter.formatToParts(noon).find(part => part.type === 'timeZoneName')?.value
})

function move(offset) {
  state.load(changeDay(state.day, offset))
}

function rangeStyle(start, end) {
  const offset = (minutes(start) / 60) - firstHour.value
  const duration = (minutes(end) - minutes(start)) / 60
  return {
    top: 'calc(' + offset + ' * var(--hour) + 3px)',
    height: 'max(18px, calc(' + duration + ' * var(--hour) - 6px))',
  }
}

function bookingsFor(employeeId) {
  return appointments.value.filter(item => item.employee_id === employeeId)
}

function openHour(column, hour) {
  return !column.on_leave && column.opens &&
    minutes(column.opens) <= hour * 60 && minutes(column.closes) >= (hour + 1) * 60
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
  if (openHour(column, hour)) range.last = hour
}

function finish() {
  const range = selection.value
  selection.value = null
  if (!range) return
  openSlot(range.employeeId, range.first, range.last)
}

function openSlot(employeeId, first, last = first) {
  const interval = hourRange(first, last)
  const data = { employee_id: employeeId, day: state.day, ...interval }
  state.open(state.can('calendar.write') ? 'booking' : 'task', data)
}

function participantNames(item) {
  return item.client_ids.map(id => state.client(id)?.name).filter(Boolean).join(', ')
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
      <div class="date-control">
        <h1>{{ formatDay(state.day) }}</h1>
        <span>{{ dayLabel }}</span>
        <CalendarDays :size="18" />
        <input
          aria-label="Выбрать дату"
          type="date"
          :value="state.day"
          @change="$event.target.value && state.load($event.target.value)"
        >
      </div>
      <div class="day-buttons">
        <button class="icon" aria-label="Предыдущий день" @click="move(-1)"><ChevronLeft /></button>
        <button class="today" @click="state.load(state.today)">Сегодня</button>
        <button class="icon" aria-label="Следующий день" @click="move(1)"><ChevronRight /></button>
      </div>
      <button v-if="state.can('calendar.write')" class="primary new-booking" @click="state.open('booking')">
        <Plus /> <span>Запись</span>
      </button>
    </header>

    <div v-if="datedTasks.length" class="day-tasks">
      <ListChecks :size="17" />
      <button v-for="task in datedTasks" :key="task.id" @click="state.open('task', task)">
        <strong>{{ shortTime(task.due_time) }}</strong> {{ task.title }}
      </button>
    </div>

    <div v-if="columns.length" class="grid-scroll">
      <div class="day-grid" :style="{ '--columns': columns.length }">
        <div class="time-head" :title="state.session.timezone">{{ timeZoneLabel }}</div>
        <div v-for="column in columns" :key="column.employee_id" class="teacher">
          <PersonAvatar :name="state.employee(column.employee_id).name" />
          <span>
            {{ state.employee(column.employee_id).name }}
            <small>{{ column.on_leave ? 'В отпуске' : state.employee(column.employee_id).position }}</small>
          </span>
        </div>

        <div class="time-axis">
          <div v-for="hour in hours" :key="hour">{{ clockAt(hour) }}</div>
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
            :disabled="!openHour(column, hour)"
            :class="{ selected: selected(column, hour) }"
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
            :class="{ short: minutes(item.end) - minutes(item.start) < 50 }"
            :style="rangeStyle(item.start, item.end)"
            :disabled="!state.can('calendar.write')"
            :title="participantNames(item) + ' · ' + item.subject"
            @click="state.open('booking', item)"
          >
            <span class="lesson-time">
              {{ shortTime(item.start) }} – {{ shortTime(item.end) }}
              <span v-if="item.client_ids.length" class="seats">
                <UserRound :size="12" />{{ item.client_ids.length }}/{{ item.capacity ?? column.capacity }}
              </span>
            </span>
            <strong>{{ participantNames(item) || item.subject }}</strong>
            <span v-if="minutes(item.end) - minutes(item.start) > 75">{{ item.subject }}</span>
          </button>
        </div>
      </div>
    </div>
    <p v-else-if="!state.error" class="empty">{{ state.pending ? 'Загрузка календаря…' : 'Нет сотрудников, ведущих приём' }}</p>
  </section>
</template>
