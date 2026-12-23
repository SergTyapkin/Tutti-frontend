<script setup>
import { computed, ref } from 'vue'
import { clockAt } from '../shared/time.js'

const props = defineProps({
  teachers: { type: Array, required: true },
  chosen: { type: Object, default: null },
  time: { type: Number, default: null },
})
const emit = defineEmits(['select', 'select-time'])
const dragging = ref(null)
let suppressClick = false
const rows = computed(() => {
  const hours = props.teachers.flatMap(item => [...item.hours, ...item.intervals.map(slot => slot.start)])
  if (!hours.length) return []
  const first = Math.min(...hours)
  return Array.from({ length: Math.max(...hours) - first + 1 }, (_, index) => {
    const hour = first + index
    return { hour, cells: props.teachers.map(teacher => ({ teacher, slot: slotFor(teacher, hour) })) }
  })
})

function slotFor(teacher, hour) {
  const existing = teacher.intervals.find(item => item.start === hour)
  if (existing) return { ...existing, fixed: true }
  if (teacher.hours.includes(hour)) return { start: hour, end: hour + 1, fixed: false }
  return null
}

function selection(teacher, slot) {
  emit('select', { teacher, ...slot })
}

function startDrag(event, teacher, slot) {
  suppressClick = false
  if (event.pointerType !== 'mouse' || event.button !== 0) return
  if (slot.fixed) return
  dragging.value = { pointerId: event.pointerId, teacher, first: slot.start, last: slot.start }
  event.currentTarget.setPointerCapture(event.pointerId)
}

function moveDrag(event) {
  const drag = dragging.value
  if (!drag || drag.pointerId !== event.pointerId) return
  const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-free-hour]')
  if (cell?.dataset.teacher !== drag.teacher.id) return
  const hour = Number(cell.dataset.freeHour)
  const first = Math.min(drag.first, hour)
  const last = Math.max(drag.first, hour)
  if (Array.from({ length: last - first + 1 }, (_, i) => first + i)
    .every(value => drag.teacher.hours.includes(value))) drag.last = hour
}

function finishDrag(event) {
  const drag = dragging.value
  if (!drag || drag.pointerId !== event.pointerId) return
  dragging.value = null
  if (drag.first === drag.last) return
  suppressClick = true
  selection(drag.teacher, {
    start: Math.min(drag.first, drag.last),
    end: Math.max(drag.first, drag.last) + 1,
    fixed: false,
  })
}

function click(event, teacher, slot) {
  if (suppressClick && event.detail) return
  selection(teacher, slot)
}

function active(teacher, hour) {
  const drag = dragging.value
  if (drag?.teacher.id === teacher.id) {
    return hour >= Math.min(drag.first, drag.last) && hour <= Math.max(drag.first, drag.last)
  }
  return props.chosen?.teacher.id === teacher.id && hour >= props.chosen.start && hour < props.chosen.end
}
</script>

<template>
  <div v-if="rows.length" class="client-grid-scroll">
    <div class="client-grid" :style="{ '--teacher-count': teachers.length }">
      <span class="time-heading">Время</span>
      <strong v-for="teacher in teachers" :key="teacher.id" class="client-teacher">{{ teacher.name }}</strong>
      <template v-for="{ hour, cells } in rows" :key="hour">
        <button
          type="button"
          class="client-hour"
          :disabled="!cells.some(cell => cell.slot)"
          :aria-pressed="time === hour"
          @click="emit('select-time', hour)"
        >
          {{ clockAt(hour) }}
        </button>
        <div v-for="{ teacher, slot } in cells" :key="teacher.id" class="client-slot">
          <button
            v-if="slot"
            type="button"
            :aria-label="teacher.name + ', ' + clockAt(slot.start) + '–' + clockAt(slot.end)"
            :aria-pressed="active(teacher, hour)"
            :data-free-hour="slot.fixed ? undefined : hour"
            :data-teacher="teacher.id"
            @pointerdown="startDrag($event, teacher, slot)"
            @pointermove="moveDrag"
            @pointerup="finishDrag"
            @pointercancel="dragging = null"
            @click="click($event, teacher, slot)"
          >
            {{ clockAt(slot.start) }}–{{ clockAt(slot.end) }}
          </button>
          <span v-else aria-hidden="true">—</span>
        </div>
      </template>
    </div>
  </div>
  <p v-else class="muted">Свободного времени на этот день нет.</p>
</template>

<style lang="stylus" scoped>
.client-grid-scroll
  overflow auto
  border 1px solid var(--line)
  border-radius 8px
  max-height 520px

.client-grid
  --column 132px
  --hours 60px
  display grid
  grid-template-columns var(--hours) repeat(var(--teacher-count), minmax(var(--column), 1fr))
  min-width calc(var(--hours) + var(--teacher-count) * var(--column))
  width 100%
  text-align center
  font-size 12px

.time-heading, .client-teacher
  position sticky
  top 0
  z-index 2
  padding 8px 4px
  background var(--panel)
  border-bottom 1px solid var(--line)

.time-heading, .client-hour
  position sticky
  left 0
  background var(--panel)
  text-align center
  color var(--muted)

.time-heading
  z-index 3

.client-hour
  z-index 1
  border-bottom 1px solid var(--line)

  &:disabled
    opacity .6

  &[aria-pressed='true']
    color var(--accent-ink)
    background var(--warm-hover)

.client-slot
  padding 4px
  display grid
  place-items stretch
  min-height 40px
  border-left 1px solid var(--line)
  border-bottom 1px solid var(--line)

  span
    place-self center
    color var(--muted)

  button
    text-align center
    user-select none
    border-radius 6px
    background var(--neutral-tint)
    color var(--text)

    &:hover, &[aria-pressed='true']
      background var(--warm-hover)
      color var(--accent-ink)
</style>
