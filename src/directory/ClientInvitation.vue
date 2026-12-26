<script setup>
import { ref } from 'vue'
import ShareLink from '../shared/ShareLink.vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const props = defineProps({ client: { type: Object, required: true } })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const invitation = ref(props.client.invitation || '')

function issue() {
  submit(async () => {
    const result = await state.request('/clients/' + props.client.id + '/invite', { method: 'POST' })
    invitation.value = result.invitation
  })
}
</script>

<template>
  <section class="form">
    <h3>Кабинет ученика</h3>
    <ShareLink v-if="invitation" :key="invitation" :url="invitation" />
    <button class="secondary" :disabled="busy" @click="issue">
      {{ invitation ? 'Заменить ссылку' : 'Выпустить ссылку приглашения' }}
    </button>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </section>
</template>
