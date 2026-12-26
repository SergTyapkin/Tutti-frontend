<script setup>
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { changeDay, formatDay } from '../shared/time.js'

const props = defineProps({
  today: { type: String, required: true },
  periods: { type: Array, default: () => [] },
  label: { type: String, default: 'Даты отпуска' },
  minDate: { type: String, default: '' },
  initialHint: { type: String, default: 'Выберите первый и последний день отпуска.' },
  endHint: { type: String, default: 'Выберите последний день.' },
  disabled: Boolean,
})
const range = defineModel({ type: Object, required: true })
const month = ref((range.value.first_day || props.today).slice(0, 7) + '-01')
const conflict = ref(false)
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const days = computed(() => {
  const shift = (new Date(month.value + 'T12:00Z').getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => changeDay(month.value, index - shift))
})

function move(offset) {
  const date = new Date(month.value + 'T12:00Z')
  date.setUTCMonth(date.getUTCMonth() + offset)
  month.value = date.toISOString().slice(0, 10)
}

function choose(day) {
  const { first_day: first, last_day: last } = range.value
  conflict.value = Boolean(first && !last && day >= first && overlapsLeave(first, day))
  if (conflict.value) return

  range.value = !first || last || day < first
    ? { first_day: day, last_day: '' }
    : { first_day: first, last_day: day }
}

function overlapsLeave(first, last = first) {
  return props.periods.some(period => period.first_day <= last && period.last_day >= first)
}
</script>

<template>
  <fieldset class="range-picker" :disabled="disabled">
    <legend>{{ label }}</legend>
    <header>
      <strong aria-live="polite">{{ formatDay(month, { month: 'long', year: 'numeric' }) }}</strong>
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
    <div class="picker-grid">
      <span v-for="name in weekdays" :key="name">{{ name }}</span>
      <button
        v-for="day in days"
        :key="day"
        type="button"
        :aria-label="overlapsLeave(day) ? day + ', отпуск' : day"
        :disabled="day < minDate || overlapsLeave(day)"
        :aria-pressed="day === range.first_day || day === range.last_day"
        :class="{
          outside: day.slice(0, 7) !== month.slice(0, 7),
          current: day === today,
          'existing-leave': overlapsLeave(day),
          'in-range': day > range.first_day && day < range.last_day,
        }"
        @click="choose(day)"
      >
        {{ Number(day.slice(-2)) }}
      </button>
    </div>
    <p class="muted" aria-live="polite">
      <template v-if="conflict">Выбранный период пересекается с добавленным отпуском.</template>
      <template v-else-if="range.last_day">
        {{ formatDay(range.first_day) }} — {{ formatDay(range.last_day) }}
      </template>
      <template v-else-if="range.first_day">
        С {{ formatDay(range.first_day) }}. {{ endHint }}
      </template>
      <template v-else>{{ initialHint }}</template>
    </p>
  </fieldset>
</template>

<style lang="stylus" scoped>
.range-picker
  width min(100%, 324px)
  justify-self center

  header
    display flex
    align-items center
    padding 0 4px
    margin-top 5px

  strong
    margin-right auto
    font-size 14px

    &::first-letter
      text-transform uppercase

  .in-range
    width 100%
    border-radius 5px
    color var(--accent-ink)
    background var(--warm-hover)

  button.existing-leave
    width 100%
    border-radius 5px
    color var(--muted)
    background var(--hover)

  button
    transition color .14s, background-color .14s

  > p
    padding-inline 4px
</style>
