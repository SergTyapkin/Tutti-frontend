<script setup>
import { ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import VerifyPhone from './VerifyPhone.vue'

const state = useWorkspace()
const { profile, provider, onSaved } = state.modal.data
const { submit, busy, error } = useSubmission()
const proof = ref('')

function save() {
  submit(async () => {
    const updated = await state.request('/account/link', { method: 'POST', body: { proof: proof.value } })
    onSaved(updated)
    state.close()
  })
}
</script>

<template>
  <div class="form">
    <p v-if="!provider" class="muted">Подтвердите новый номер через Telegram или MAX. При смене номера прежние привязки и другие сеансы будут отключены.</p>
    <VerifyPhone
      :providers="provider ? [provider] : profile.providers"
      :initial-phone="provider ? profile.phone : ''"
      :fixed-phone="!!provider"
      @verified="proof = $event"
    />
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button
      v-if="proof"
      class="primary"
      :disabled="busy"
      @click="save"
    >
      Подтвердить
    </button>
  </div>
</template>
