<script setup>
import { onMounted, ref } from 'vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const policy = ref(null)

onMounted(() => submit(async () => { policy.value = await state.request('/booking-policy') }))

function save() {
  submit(async () => {
    await state.request('/booking-policy', { method: 'PUT', body: policy.value })
    state.close()
  })
}
</script>

<template>
  <form v-if="policy" class="form" @submit.prevent="save">
    <label class="inline">
      <input v-model="policy.cancel_enabled" type="checkbox">
      Клиенты могут отменять свои записи
    </label>
    <label v-if="policy.cancel_enabled">Не позднее чем за столько часов до занятия
      <input
        v-model.number="policy.cancel_notice_hours"
        type="number"
        min="0"
        max="720"
        required
      >
    </label>
    <label class="inline">
      <input v-model="policy.move_enabled" type="checkbox">
      Клиенты могут переносить свои записи
    </label>
    <label v-if="policy.move_enabled">Не позднее чем за столько часов до занятия
      <input
        v-model.number="policy.move_notice_hours"
        type="number"
        min="0"
        max="720"
        required
      >
    </label>
    <button class="primary" :disabled="busy">Сохранить</button>
  </form>
  <p v-else-if="busy" class="muted" role="status">Загрузка настроек…</p>
  <p v-if="error" class="alert" role="alert">{{ error }}</p>
</template>
