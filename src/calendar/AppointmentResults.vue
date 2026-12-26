<script setup>
import { ChevronRight } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { formatDay, shortTime } from '../shared/time.js'

defineProps({
  bookings: { type: Array, required: true },
  error: { type: String, default: '' },
  pending: Boolean,
  emptyText: { type: String, default: '' },
})
defineEmits(['open'])
const state = useWorkspace()
</script>

<template>
  <div class="results">
    <button
      v-for="item in bookings"
      :key="item.id"
      class="result"
      type="button"
      @click="$emit('open', item)"
    >
      <span>{{ item.subject }}<small>{{ state.employee(item.employee_id)?.name }}</small></span>
      <small>{{ formatDay(item.day) }}, {{ shortTime(item.start) }}</small><ChevronRight :size="16" />
    </button>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-else-if="pending" class="muted" role="status">Загрузка…</p>
    <p v-else-if="!bookings.length && emptyText" class="muted">{{ emptyText }}</p>
  </div>
</template>
