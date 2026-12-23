<script setup>
import { computed, onMounted, ref } from 'vue'
import { Check, Pencil, ShieldCheck } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import NotificationSettings from './NotificationSettings.vue'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const profile = ref(null)
const current = ref('')
const password = ref('')
const repeat = ref('')
const changingPassword = ref(false)
const name = ref('')
const dirty = computed(() => name.value.trim() !== profile.value?.name)
const message = ref('')

onMounted(() => submit(async () => {
  profile.value = await state.request('/account')
  name.value = profile.value.name
}))

function verifyPhone(provider = '') {
  state.open('verifyPhone', {
    profile: profile.value,
    provider,
    onSaved(updated) {
      profile.value = updated
      message.value = 'Привязка сохранена'
    },
  })
}

function clearMessage() {
  message.value = ''
  error.value = ''
}

function save() {
  clearMessage()
  submit(async () => {
    const { version } = profile.value
    profile.value = await state.request('/account', { method: 'PUT', body: { name: name.value.trim(), version } })
    name.value = profile.value.name
    state.session = await state.request('/session')
    await state.load()
    message.value = 'Профиль сохранён'
  })
}

function updatePassword() {
  if (password.value !== repeat.value) {
    error.value = 'Пароли не совпадают'
    return
  }
  submit(async () => {
    await state.request('/account/password', {
      method: 'PUT', body: { current_password: current.value, password: password.value },
    })
    current.value = ''
    password.value = ''
    repeat.value = ''
    changingPassword.value = false
    message.value = 'Пароль изменён. Другие сеансы завершены.'
  })
}

function disconnect(provider) {
  submit(async () => {
    profile.value = await state.request('/account/links/' + provider, { method: 'DELETE' })
    message.value = 'Мессенджер отключён'
  })
}
</script>

<template>
  <section class="page">
    <header class="page-header">
      <h1>Мой аккаунт</h1>
    </header>
    <div v-if="profile" class="preferences">
      <form class="form" @submit.prevent="save">
        <h2>Профиль</h2>
        <label for="profile-name">Имя и фамилия</label>
        <div class="profile-name">
          <input
            id="profile-name"
            v-model="name"
            required
            maxlength="120"
          >
          <Transition name="fade">
            <button
              v-if="dirty"
              class="icon"
              aria-label="Сохранить имя"
              :disabled="busy"
            >
              <Check />
            </button>
          </Transition>
        </div>
      </form>
      <section class="form">
        <h2>Телефон и мессенджеры</h2>
        <div class="profile-phone">
          <strong>{{ profile.phone }}</strong>
          <button
            class="icon"
            aria-label="Изменить телефон"
            :disabled="!profile.providers.length"
            @click="verifyPhone()"
          >
            <Pencil />
          </button>
        </div>
        <p v-if="state.session.kind === 'staff'" class="muted">
          Привяжите бота, чтобы получать уведомления и управлять Tutti через мессенджер.
        </p>
        <div v-for="provider in ['telegram', 'max']" :key="provider" class="link-status">
          <span>{{ provider === 'telegram' ? 'Telegram' : 'MAX' }}</span>
          <template v-if="profile.linked.includes(provider)">
            <span class="success"><ShieldCheck :size="16" /> Привязан</span>
            <a
              v-if="profile.bot_links?.[provider]"
              class="link"
              :href="profile.bot_links[provider]"
              target="_blank"
              rel="noopener noreferrer"
            >Открыть бота</a>
            <button v-if="profile.linked.length > 1" class="link" @click="disconnect(provider)">Отключить</button>
          </template>
          <button v-else-if="profile.providers.includes(provider)" class="secondary" @click="verifyPhone(provider)">Привязать</button>
          <span v-else class="muted">Бот не настроен</span>
        </div>
      </section>
      <NotificationSettings />
      <form class="form" @submit.prevent="updatePassword">
        <h2>Безопасность</h2>
        <button
          v-if="!changingPassword"
          type="button"
          class="secondary"
          @click="changingPassword = true"
        >
          Изменить пароль
        </button>
        <div v-else class="form password-editor">
          <label>Текущий пароль<input
            v-model="current"
            type="password"
            required
            autocomplete="current-password"
          ></label>
          <label>Новый пароль<input
            v-model="password"
            type="password"
            required
            minlength="12"
            maxlength="256"
            autocomplete="new-password"
            placeholder="От 12 символов"
          ></label>
          <label>Повторите пароль<input
            v-model="repeat"
            type="password"
            required
            autocomplete="new-password"
          ></label>
          <div class="actions">
            <button type="button" class="secondary" @click="changingPassword = false">Отмена</button>
            <button class="primary" :disabled="busy">Изменить пароль</button>
          </div>
        </div>
      </form>
    </div>
    <div
      v-if="error || message"
      class="notice"
      role="status"
      @click="clearMessage"
    >
      {{ error || message }}
    </div>
  </section>
</template>
