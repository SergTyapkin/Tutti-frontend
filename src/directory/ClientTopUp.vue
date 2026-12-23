<script setup>
import { ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import BalanceFields from './BalanceFields.vue'

const state = useWorkspace()
const { client, price } = state.modal.data
const { submit, busy, error } = useSubmission()
const data = ref(null)

function save() {
  if (!data.value) return
  submit(async () => {
    await state.request('/clients/' + client.id + '/top-ups', { method: 'POST', body: data.value })
    state.open('clientInfo', client)
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <BalanceFields v-model="data" :price="price" />
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy || !data">Пополнить</button>
  </form>
</template>
