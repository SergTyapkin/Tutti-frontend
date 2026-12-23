<script setup>
import { computed } from 'vue'
import { minutes } from '../shared/time.js'

defineProps({ label: { type: String, required: true } })
const opens = defineModel('opens', { type: String, required: true })
const closes = defineModel('closes', { type: String, required: true })
const first = 8 * 60
const last = 23 * 60
const step = 30
const ticks = Array.from({ length: 16 }, (_, index) => index + 8)
const labels = new Set([8, 11, 14, 17, 20, 23])

function sliderValue(clock, fallback) {
  if (!/^\d{2}:\d{2}$/.test(clock)) return fallback
  const value = Math.round(minutes(clock) / step) * step
  return Math.max(first, Math.min(last, value))
}

const start = computed(() => Math.min(sliderValue(opens.value, first), last - step))
const end = computed(() => Math.max(sliderValue(closes.value, last), start.value + step))
const percent = value => (value - first) / (last - first) * 100 + '%'
const track = computed(() => ({
  '--from': percent(start.value),
  '--to': percent(end.value),
}))

function clock(value) {
  const hour = String(Math.floor(value / 60)).padStart(2, '0')
  return hour + (value % 60 ? ':30' : ':00')
}

function moveStart(event) {
  const value = Math.min(event.target.valueAsNumber, end.value - step)
  opens.value = clock(value)
  if (!closes.value) closes.value = clock(end.value)
  event.target.value = value
}

function moveEnd(event) {
  const value = Math.max(event.target.valueAsNumber, start.value + step)
  closes.value = clock(value)
  if (!opens.value) opens.value = clock(start.value)
  event.target.value = value
}
</script>

<template>
  <div class="work-range" role="group" :aria-label="label">
    <div class="fields">
      <label>Начало
        <input
          v-model.trim="opens"
          type="text"
          maxlength="5"
          placeholder="08:00"
          required
        >
      </label>
      <label>Конец
        <input
          v-model.trim="closes"
          type="text"
          maxlength="5"
          placeholder="23:00"
          required
        >
      </label>
    </div>
    <div class="range-scale" aria-hidden="true">
      <span v-for="hour in ticks" :key="hour">{{ labels.has(hour) ? hour + ':00' : '' }}</span>
    </div>
    <div class="range-track" :style="track">
      <input
        type="range"
        aria-label="Начало интервала"
        :aria-valuetext="clock(start)"
        :min="first"
        :max="last"
        :step="step"
        :value="start"
        @input="moveStart"
      >
      <input
        type="range"
        aria-label="Конец интервала"
        :aria-valuetext="clock(end)"
        :min="first"
        :max="last"
        :step="step"
        :value="end"
        @input="moveEnd"
      >
    </div>
  </div>
</template>

<style lang="stylus" scoped>
.work-range
  min-width 0

.range-scale
  display flex
  justify-content space-between
  margin 8px 8px 1px
  font-size 10px
  color var(--muted)

  span
    position relative
    width 0
    height 18px
    display flex
    justify-content center

    &::after
      content ''
      position absolute
      bottom 0
      width 1px
      height 4px
      background var(--field-edge)

.range-track
  display grid
  align-items center
  height 22px
  position relative

  &::before
    content ''
    position absolute
    inset-inline 8px
    height 4px
    border-radius 4px
    background linear-gradient(to right, var(--line) var(--from), var(--accent) var(--from), var(--accent) var(--to), var(--line) var(--to))

  input
    grid-area 1 / 1
    appearance none
    pointer-events none
    position relative
    margin 0
    padding 0
    height 22px
    border 0
    background transparent

    &:focus
      outline none

    &::-webkit-slider-thumb
      appearance none
      pointer-events auto
      width 16px
      height 16px
      border 2px solid var(--panel)
      border-radius 50%
      background var(--accent)
      cursor ew-resize

    &::-moz-range-thumb
      pointer-events auto
      box-sizing border-box
      width 16px
      height 16px
      border 2px solid var(--panel)
      border-radius 50%
      background var(--accent)
      cursor ew-resize
</style>
