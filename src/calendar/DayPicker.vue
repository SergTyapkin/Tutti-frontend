<script setup>
import { computed, ref, useId, useTemplateRef } from 'vue'
import { ChevronLeft, ChevronRight, ChevronDown } from '@lucide/vue'
import { changeDay, formatDay } from '../shared/time.js'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
const props = defineProps({
  date: { type: String, default: '' },
  minDate: { type: String, default: '' },
  monthOnly: Boolean,
  disabled: Boolean,
})
const emit = defineEmits(['select'])
const dayValue = computed(() => props.date || state.day)
const panel = useTemplateRef('panel')
const trigger = useTemplateRef('trigger')
const id = useId()
const month = ref('')
const mode = ref('days')
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const selectedDate = computed(() => {
  const sameYear = dayValue.value.slice(0, 4) === state.today.slice(0, 4)
  const label = formatDay(dayValue.value, {
    day: props.monthOnly ? undefined : 'numeric',
    month: 'long',
    year: sameYear ? undefined : 'numeric',
  }).replace(' г.', '')
  return props.monthOnly ? label.charAt(0).toUpperCase() + label.slice(1) : label
})
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('ru-RU', { month: 'short' }).format(new Date(2026, i, 1)),
)
const days = computed(() => {
  if (!month.value) return []
  const shift = (new Date(month.value + 'T12:00Z').getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => changeDay(month.value, i - shift))
})

function onOpen(event) {
  if (event.newState !== 'open') return
  mode.value = props.monthOnly ? 'months' : 'days'
  month.value = dayValue.value.slice(0, 7) + '-01'
  const box = trigger.value.getBoundingClientRect()
  const left = Math.max(10, Math.min(window.innerWidth - 320, box.left))
  panel.value.style.left = left + 'px'
  const height = props.monthOnly ? 310 : 365
  panel.value.style.top = Math.min(box.bottom + 10, Math.max(10, window.innerHeight - height)) + 'px'
}

function move(delta) {
  const date = new Date(month.value + 'T12:00Z')
  date.setUTCMonth(date.getUTCMonth() + delta * (mode.value === 'months' ? 12 : 1))
  month.value = date.toISOString().slice(0, 10)
}

function chooseMonth(index) {
  const selected = month.value.slice(0, 5) + String(index + 1).padStart(2, '0') + '-01'
  if (props.monthOnly) return choose(selected)
  month.value = selected
  mode.value = 'days'
}

function choose(day) {
  panel.value.hidePopover()
  if (props.date || props.monthOnly) emit('select', day)
  else state.load(day)
}
</script>

<template>
  <div class="date-picker">
    <button
      ref="trigger"
      type="button"
      :popovertarget="id"
      class="date-trigger"
      :disabled="disabled"
      :aria-label="monthOnly ? 'Выбрать месяц, ' + selectedDate : 'Выбрать дату'"
    >
      {{ selectedDate }}
      <ChevronDown :size="19" />
    </button>
    <div
      :id="id"
      ref="panel"
      class="date-panel"
      popover="auto"
      @beforetoggle="onOpen"
    >
      <header>
        <strong v-if="monthOnly" class="month-title" aria-live="polite">{{ month.slice(0, 4) }}</strong>
        <button v-else class="month-title" @click="mode = mode === 'days' ? 'months' : 'days'">
          {{ mode === 'days' && month ? formatDay(month, { month: 'long', year: 'numeric' }).replace(' г.', '') : month.slice(0, 4) }}
          <ChevronDown :size="15" />
        </button>
        <button
          class="icon"
          :aria-label="monthOnly ? 'Предыдущий год' : 'Назад'"
          :disabled="monthOnly && month.slice(0, 4) === '2000'"
          @click="move(-1)"
        >
          <ChevronLeft />
        </button>
        <button
          class="icon"
          :aria-label="monthOnly ? 'Следующий год' : 'Вперёд'"
          :disabled="monthOnly && month.slice(0, 4) === '9998'"
          @click="move(1)"
        >
          <ChevronRight />
        </button>
      </header>
      <Transition name="fade" mode="out-in">
        <div v-if="mode === 'days'" :key="month" class="picker-grid">
          <span v-for="label in weekdays" :key="label">{{ label }}</span>
          <button
            v-for="day in days"
            :key="day"
            :aria-label="day"
            :aria-pressed="day === dayValue"
            :disabled="!!minDate && day < minDate"
            :class="{ outside: day.slice(0, 7) !== month.slice(0, 7), current: day === state.today }"
            @click="choose(day)"
          >
            {{ Number(day.slice(-2)) }}
          </button>
        </div>
        <div v-else :key="'months' + month" class="picker-grid months">
          <button
            v-for="(label, index) in months"
            :key="label"
            :aria-pressed="monthOnly
              ? month.slice(0, 4) === dayValue.slice(0, 4) && index + 1 === Number(dayValue.slice(5, 7))
              : index + 1 === Number(month.slice(5, 7))"
            @click="chooseMonth(index)"
          >
            {{ label }}
          </button>
        </div>
      </Transition>
    </div>
  </div>
</template>
