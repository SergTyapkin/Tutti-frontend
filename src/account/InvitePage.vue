<script setup>
import { onMounted, ref } from 'vue'
import { api, errorText } from '../shared/api.js'
import { useWorkspace } from '../workspace.js'
import VerifyPhone from './VerifyPhone.vue'

const state = useWorkspace()
const invitation = window.location.hash.slice(1)
const account = ref(null)
const proof = ref('')
const password = ref('')
const confirm = ref('')
const busy = ref(false)
const error = ref('')

onMounted(async () => {
  try {
    account.value = await api('/invitations/inspect', { method: 'POST', body: { token: invitation } })
  } catch (reason) {
    error.value = errorText(reason)
  }
})

async function activate() {
  if (busy.value || !proof.value) return
  if (password.value !== confirm.value) {
    error.value = 'Пароли не совпадают'
    return
  }
  busy.value = true
  try {
    const session = await api('/invitations/activate', {
      method: 'POST',
      body: { token: invitation, proof: proof.value, password: password.value },
    })
    await state.enter(session, { switched: true })
  } catch (reason) {
    error.value = errorText(reason)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="join-page">
    <form class="form" @submit.prevent="activate">
      <div class="brand"><img src="/tutti.svg" alt="">Tutti</div>
      <h1>Активация аккаунта</h1>
      <template v-if="account">
        <p>{{ account.name }}, подтвердите телефон и создайте пароль для входа.</p>
        <VerifyPhone
          :providers="account.providers"
          :invitation="invitation"
          :initial-phone="account.phone || ''"
          @verified="proof = $event"
        />
        <Transition name="fade">
          <div v-if="proof" class="form">
            <label>Новый пароль<input
              v-model="password"
              type="password"
              required
              autocomplete="new-password"
              minlength="12"
              maxlength="256"
              placeholder="От 12 символов"
            ></label>
            <label>Повторите пароль<input
              v-model="confirm"
              type="password"
              required
              autocomplete="new-password"
            ></label>
            <button class="primary" :disabled="busy">Установить пароль и войти</button>
          </div>
        </Transition>
      </template>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
      <a v-if="!account && error" class="link" href="/">Вернуться ко входу</a>
    </form>
  </main>
</template>
