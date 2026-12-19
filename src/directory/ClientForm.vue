<script setup>
import { ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const name = ref('')
const phone = ref('')
const booking = state.modal.data.booking

function save() {
  submit(async () => {
    const client = await state.request('/clients', {
      method: 'POST',
      body: { name: name.value, phone: phone.value || null },
    })
    await state.load()
    if (booking) {
      state.open('booking', { ...booking, client_ids: [...booking.client_ids, client.id] })
    } else {
      state.open('clientInfo', client)
    }
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <label>Имя и фамилия<input
      v-model.trim="name"
      required
      maxlength="120"
      autofocus
    ></label>
    <label>Телефон<input
      v-model.trim="phone"
      type="tel"
      maxlength="32"
      placeholder="Необязательно"
    ></label>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div class="actions">
      <button
        v-if="booking"
        type="button"
        class="secondary"
        @click="state.open('booking', booking)"
      >
        Назад
      </button>
      <button class="primary" :disabled="busy || !name">Создать</button>
    </div>
  </form>
</template>
