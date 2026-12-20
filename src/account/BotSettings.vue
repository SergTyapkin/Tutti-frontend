<script setup>
import { onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const bots = ref([])

onMounted(() => submit(async () => {
  bots.value = (await state.request('/bot-settings')).map(bot => ({ ...bot, token: '' }))
}))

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
      <p class="muted">Сохраните имя и токен. Tutti получает события автоматически через длинный опрос. Если бот раньше использовал вебхук, снимите подписку у провайдера перед подключением.</p>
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
      </form>
    </div>
  </section>
</template>
