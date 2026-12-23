<script setup>
import { onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatDay, shortTime } from '../shared/time.js'
import { openBooking } from './openBooking.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const data = state.modal.data
const occurrences = ref([])

onMounted(() => submit(async () => {
  const series = await state.request('/appointment-series/' + data.id)
  occurrences.value = series.occurrences
}))
</script>

<template>
  <div class="form">
    <p v-if="busy" class="muted">Загрузка серии…</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <ul class="results calendar-occurrences">
      <li v-for="item in occurrences" :key="item.id">
        <button
          type="button"
          class="result"
          :disabled="item.cancelled"
          @click="openBooking(state, item, { type: 'series', data })"
        >
          <span>{{ formatDay(item.day) }}, {{ shortTime(item.start) }}</span>
          <small v-if="item.paused">На паузе</small>
          <small v-else-if="item.cancelled">Отменено</small>
          <small v-else-if="item.day !== item.original_day">Перенос с {{ formatDay(item.original_day) }}</small>
        </button>
      </li>
    </ul>
  </div>
</template>
