<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ArrowRight, Eye, EyeOff } from '@lucide/vue'
import { api, errorText } from '../shared/api.js'
import { useWorkspace } from '../workspace.js'
import BotAccess from './BotAccess.vue'

const state = useWorkspace()
const route = useRoute()
const clientLogin = computed(() => !!route.meta.client)
const phone = ref('')
const password = ref('')
const visible = ref(false)
const busy = ref(false)
const mode = ref('password')
watch(clientLogin, () => {
  state.error = ''
  password.value = ''
  mode.value = 'password'
})

async function submit() {
  if (busy.value) return
  busy.value = true
  state.error = ''
  try {
    const session = await api(clientLogin.value ? '/session/client' : '/session', {
      method: 'POST',
      body: { phone: phone.value.trim(), password: password.value },
    })
    await state.enter(session)
  } catch (error) {
    state.error = errorText(error)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-art" aria-hidden="true">
      <div class="brand"><img src="/tutti.svg" alt="">Tutti</div>
      <div class="wave">
        <i
          v-for="(height, index) in [13, 30, 48, 30, 61, 93, 73, 100, 54, 25, 45, 70, 38, 22, 12]"
          :key="index"
          :style="{ height: height + '%' }"
        />
      </div>
      <p>Музыкальная школа</p>
    </section>

    <section class="login-form form">
      <div class="brand compact-brand"><img src="/tutti.svg" alt="">Tutti</div>
      <h1>Вход в Tutti</h1>
      <p class="muted">{{ clientLogin ? 'Кабинет клиента' : 'Аккаунт сотрудника' }}</p>
      <Transition name="fade" mode="out-in">
        <form
          v-if="mode === 'password'"
          key="password"
          class="form"
          @submit.prevent="submit"
        >
          <label>Телефон
            <input
              v-model="phone"
              type="tel"
              placeholder="+7 900 000-00-00"
              required
              autocomplete="username"
              maxlength="120"
            >
          </label>
          <label>Пароль
            <span class="password-field">
              <input
                v-model="password"
                :type="visible ? 'text' : 'password'"
                required
                autocomplete="current-password"
                maxlength="256"
              >
              <button
                type="button"
                class="icon"
                :aria-label="visible ? 'Скрыть пароль' : 'Показать пароль'"
                @click="visible = !visible"
              >
                <EyeOff v-if="visible" /><Eye v-else />
              </button>
            </span>
          </label>
          <p v-if="state.error" class="alert" role="alert">{{ state.error }}</p>
          <button class="primary" :disabled="busy">{{ busy ? 'Вход…' : 'Войти' }}<ArrowRight /></button>
          <button
            type="button"
            class="link"
            :disabled="busy"
            @click="mode = 'bot'"
          >
            Войти через Telegram или MAX
          </button>
          <button
            type="button"
            class="link"
            :disabled="busy"
            @click="mode = 'recovery'"
          >
            Забыли пароль?
          </button>
        </form>
        <div v-else :key="mode" class="form">
          <BotAccess :client="clientLogin" :recovery="mode === 'recovery'" />
          <button type="button" class="link" @click="mode = 'password'">Войти с паролем</button>
        </div>
      </Transition>
      <RouterLink class="link" :to="clientLogin ? '/' : '/cabinet'">
        {{ clientLogin ? 'Вход для сотрудников' : 'Вход для клиентов' }}
      </RouterLink>
    </section>
  </main>
</template>
