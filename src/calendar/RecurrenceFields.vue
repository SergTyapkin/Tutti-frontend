<script setup>
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'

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
    <div class="field booking-picker">
      Повторять до
      <DeadlinePicker
        mode="date"
        field="Повторять до"
        :date="rule.last_day"
        @save="rule.last_day = $event"
      />
    </div>
    <p class="muted">До 100 занятий в пределах 366 дней. Дата окончания включается.</p>
  </div>
</template>
