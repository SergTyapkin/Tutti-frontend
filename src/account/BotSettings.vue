<script setup>
import { onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const bots = ref([])
const copied = ref('')
const instructions = {
  telegram: 'https://core.telegram.org/bots/api#setwebhook',
  max: 'https://dev.max.ru/docs-api/methods/POST/subscriptions',
}

onMounted(() => submit(async () => {
  bots.value = (await state.request('/bot-settings')).map(bot => ({ ...bot, token: '' }))
}))

async function copySecret(bot) {
  try {
    await navigator.clipboard.writeText(bot.secret)
    copied.value = bot.provider
  } catch {
    copied.value = ''
  }
}

function save(bot) {
  submit(async () => {
    const body = { username: bot.username.trim().replace(/^@/, ''), token: bot.token.trim() }
    const saved = await state.request('/bot-settings/' + bot.provider, { method: 'PUT', body })
    Object.assign(bot, saved, { token: '' })
  })
}
</script>

<template>
  <section class="page">
    <header class="page-header"><h1>Боты Telegram и MAX</h1></header>
    <div class="preferences">
      <p class="muted">Добавьте имя и токен бота. Зарегистрируйте показанный адрес и секрет вебхука у провайдера. Для приёма событий нужен публичный адрес с HTTPS.</p>
      <p v-if="error" role="alert" class="alert">{{ error }}</p>
      <form
        v-for="bot in bots"
        :key="bot.provider"
        class="form bot-config"
        @submit.prevent="save(bot)"
      >
        <h2>{{ bot.provider === 'telegram' ? 'Telegram' : 'MAX' }}</h2>
        <label>Имя бота<input v-model="bot.username" required autocomplete="off"></label>
        <label>Токен<input
          v-model="bot.token"
          type="password"
          required
          autocomplete="new-password"
        ></label>
        <button class="secondary" :disabled="busy || !bot.token">Сохранить параметры</button>
        <template v-if="bot.secret">
          <label>Адрес вебхука<input :value="bot.webhook" readonly @focus="$event.target.select()"></label>
          <label>Секрет вебхука<input
            :value="bot.secret"
            type="password"
            readonly
            @focus="$event.target.select()"
          ></label>
          <button type="button" class="link" @click="copySecret(bot)">Скопировать секрет</button>
        </template>
        <a
          class="link"
          :href="instructions[bot.provider]"
          target="_blank"
          rel="noopener noreferrer"
        >Инструкция по регистрации вебхука</a>
      </form>
    </div>
  </section>
</template>
