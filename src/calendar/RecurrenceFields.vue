<script setup>
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import LinkedFields from '../shared/LinkedFields.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import { MAX_OCCURRENCES } from './recurrence.js'

defineProps({
  count: { type: [Number, String], required: true },
  error: { type: String, default: '' },
  firstDay: { type: String, required: true },
  maxDay: { type: String, required: true },
})
defineEmits(['count', 'last-day'])
const rule = defineModel({ type: Object, required: true })
const options = [
  { value: 'weeks', label: 'Недели' },
  { value: 'days', label: 'Дни' },
]
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const endFields = [
  { name: 'count', label: 'Количество занятий' },
  { name: 'date', label: 'Повторять до включительно' },
]
</script>

<template>
  <div class="form">
    <fieldset class="field">
      <legend>Повторять каждые</legend>
      <div class="fields">
        <input
          v-model.number="rule.interval"
          type="number"
          min="1"
          max="52"
          required
          aria-label="Интервал"
        >
        <ChoiceMenu v-model="rule.unit" label="Единица повторения" :options="options" />
      </div>
    </fieldset>
    <div v-if="rule.unit === 'weeks'" class="weekdays">
      <label v-for="(label, number) in weekdays" :key="label">
        <input v-model="rule.weekdays" type="checkbox" :value="number">
        {{ label }}
      </label>
    </div>
    <LinkedFields :fields="endFields">
      <template #count="{ labelId }">
        <input
          :value="count"
          type="number"
          min="2"
          :max="MAX_OCCURRENCES"
          required
          :aria-labelledby="labelId"
          @input="$emit('count', $event.target.value === '' ? '' : $event.target.valueAsNumber)"
        >
      </template>
      <template #date="{ label }">
        <DeadlinePicker
          class="booking-picker"
          mode="date"
          :field="label"
          label="Выбрать дату"
          :date="rule.last_day"
          :min-date="firstDay"
          :max-date="maxDay"
          @save="$emit('last-day', $event)"
        />
      </template>
    </LinkedFields>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </div>
</template>

<style lang="stylus" scoped>
legend
  margin-bottom 6px
</style>
