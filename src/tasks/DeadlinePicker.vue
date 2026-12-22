<script setup>
import { computed, nextTick, ref, useId, useTemplateRef } from 'vue'
import { ChevronLeft, ChevronRight, Clock3 } from '@lucide/vue'
import { changeDay, formatDay } from '../shared/time.js'
import { useWorkspace } from '../workspace.js'

const props = defineProps({
  date: { type: String, default: '' },
  time: { type: String, default: '' },
  label: { type: String, default: 'Указать срок' },
  disabled: Boolean,
  mode: { type: String, default: 'deadline' },
  field: { type: String, default: '' },
  minDate: { type: String, default: '' },
  maxDate: { type: String, default: '' },
})
const emit = defineEmits(['save'])
const state = useWorkspace()
const id = useId()
const trigger = useTemplateRef('trigger')
const panel = useTemplateRef('panel')
const timeOptions = useTemplateRef('timeOptions')
const month = ref('')
const draftDate = ref('')
const draftTime = ref('')
const showTimes = ref(false)
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const times = Array.from({ length: 48 }, (_, index) =>
  String(Math.floor(index / 2)).padStart(2, '0') + (index % 2 ? ':30' : ':00'),
)
const days = computed(() => {
  if (!month.value) return []
  const shift = (new Date(month.value + 'T12:00Z').getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => changeDay(month.value, index - shift))
})
const normalized = computed(() => {
  const text = draftTime.value.trim()
  const typed = /^\d{3,4}$/.test(text) ? text.slice(0, -2) + ':' + text.slice(-2) : text
  const match = /^(\d{1,2})(?::(\d{2}))?$/.exec(typed)
  if (!match || Number(match[1]) > 23 || Number(match[2] || 0) > 59) return ''
  return match[1].padStart(2, '0') + ':' + (match[2] || '00')
})
const label = computed(() => {
  if (props.mode === 'time') return props.time || props.label
  if (!props.date) return props.label
  const day = formatDay(props.date, { day: 'numeric', month: 'short' })
  return [day, props.time].filter(Boolean).join(' · ')
})
const cannotSave = computed(() =>
  (props.mode === 'date' && (!draftDate.value || outsideBounds(draftDate.value)))
  || ((props.mode === 'time' || Boolean(draftTime.value)) && !normalized.value),
)

function outsideBounds(day) {
  return day < props.minDate || (Boolean(props.maxDate) && day > props.maxDate)
}

function initialize(event) {
  if (event.newState !== 'open') return
  draftDate.value = outsideBounds(props.date) ? '' : props.date
  draftTime.value = props.time
  month.value = (draftDate.value || props.minDate || state.today).slice(0, 7) + '-01'
  showTimes.value = false
  const anchor = trigger.value.getBoundingClientRect()
  panel.value.style.left = Math.max(8, Math.min(anchor.left, window.innerWidth - 312)) + 'px'
  panel.value.style.top = Math.max(8, Math.min(anchor.bottom + 5, window.innerHeight - 445)) + 'px'
}

function move(delta) {
  const first = new Date(month.value + 'T12:00Z')
  first.setUTCMonth(first.getUTCMonth() + delta)
  month.value = first.toISOString().slice(0, 10)
}

async function openTimes() {
  if (showTimes.value) return
  showTimes.value = true
  await nextTick()
  const list = timeOptions.value
  const anchor = list?.querySelector('[aria-pressed="true"], [data-time="08:00"]')
  if (anchor) list.scrollTop = anchor.offsetTop
}

function escapeTime(event) {
  if (!showTimes.value) return
  event.preventDefault()
  event.stopPropagation()
  showTimes.value = false
}

function chooseTime(value) {
  draftTime.value = value
  showTimes.value = false
}

function save() {
  if (cannotSave.value) return
  emit('save', draftDate.value || (normalized.value ? state.today : ''), normalized.value)
  panel.value.hidePopover()
}
</script>

<template>
  <div class="deadline-picker">
    <button
      ref="trigger"
      class="task-deadline"
      type="button"
      :popovertarget="id"
      :disabled="disabled"
      :aria-label="field || undefined"
    >
      <Clock3 :size="14" /> {{ label }}
    </button>
    <div
      :id="id"
      ref="panel"
      class="date-panel deadline-panel"
      :class="{ 'clock-only': mode === 'time' }"
      popover="auto"
      @beforetoggle="initialize"
    >
      <header v-if="mode !== 'time'">
        <strong class="month-title">{{ month && formatDay(month, { month: 'long', year: 'numeric' }) }}</strong>
        <button
          type="button"
          class="icon"
          aria-label="Предыдущий месяц"
          @click="move(-1)"
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          class="icon"
          aria-label="Следующий месяц"
          @click="move(1)"
        >
          <ChevronRight />
        </button>
      </header>
      <div v-if="mode !== 'time'" :key="month" class="picker-grid">
        <span v-for="name in weekdays" :key="name">{{ name }}</span>
        <button
          v-for="day in days"
          :key="day"
          type="button"
          :aria-label="day"
          :aria-pressed="day === draftDate"
          :disabled="outsideBounds(day)"
          :class="{ outside: day.slice(0, 7) !== month.slice(0, 7), current: day === state.today }"
          @click="draftDate = day"
        >
          {{ Number(day.slice(-2)) }}
        </button>
      </div>
      <div v-if="mode !== 'date'" class="deadline-clock">
        <Clock3 :size="17" />
        <input
          v-model="draftTime"
          type="text"
          inputmode="numeric"
          placeholder="Указать время"
          :aria-label="field ? 'Ввести время' : 'Время задачи'"
          @focus="openTimes"
          @click="openTimes"
          @keydown.enter.prevent="showTimes = false"
          @keydown.escape="escapeTime"
        >
        <div
          v-if="showTimes"
          ref="timeOptions"
          class="time-options"
          role="group"
          aria-label="Варианты времени"
        >
          <button
            v-for="value in times"
            :key="value"
            type="button"
            :aria-pressed="value === normalized"
            :data-time="value"
            @click="chooseTime(value)"
          >
            {{ value }}
          </button>
        </div>
      </div>
      <p v-if="draftTime && !normalized" class="muted">Укажите время в формате ЧЧ:ММ</p>
      <div class="actions">
        <button
          v-if="mode === 'deadline' && draftDate"
          type="button"
          class="link"
          @click="draftDate = ''; draftTime = ''; showTimes = false"
        >
          Без срока
        </button>
        <button type="button" class="secondary" @click="panel.hidePopover()">Отмена</button>
        <button
          type="button"
          class="primary"
          :disabled="cannotSave"
          @click="save"
        >
          Готово
        </button>
      </div>
    </div>
  </div>
</template>
