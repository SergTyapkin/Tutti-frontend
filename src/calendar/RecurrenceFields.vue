<script setup>
import ChoiceMenu from '../shared/ChoiceMenu.vue'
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
</script>

<template>
  <div class="form">
    <div class="fields">
      <label>Интервал
        <input
          v-model.number="rule.interval"
          type="number"
          min="1"
          max="52"
          required
        >
      </label>
      <div class="field">
        Единица повторения
        <ChoiceMenu v-model="rule.unit" label="Единица повторения" :options="options" />
      </div>
    </div>
    <div v-if="rule.unit === 'weeks'" class="weekdays">
      <label v-for="(label, number) in weekdays" :key="label">
        <input v-model="rule.weekdays" type="checkbox" :value="number">
        {{ label }}
      </label>
    </div>
    <div class="fields">
      <label>Количество занятий
        <input
          :value="count"
          type="number"
          min="2"
          :max="MAX_OCCURRENCES"
          required
          @input="$emit('count', $event.target.value === '' ? '' : $event.target.valueAsNumber)"
        >
      </label>
      <div class="field booking-picker">
        Повторять до включительно
        <DeadlinePicker
          mode="date"
          field="Повторять до"
          label="Выбрать дату"
          :date="rule.last_day"
          :min-date="firstDay"
          :max-date="maxDay"
          @save="$emit('last-day', $event)"
        />
      </div>
    </div>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </div>
</template>
