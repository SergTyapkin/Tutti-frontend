<script setup>
import { onMounted, ref } from 'vue'
import { api, errorText } from '../shared/api.js'
import { useWorkspace } from '../workspace.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'

const props = defineProps({
  client: Boolean,
  recovery: Boolean,
})
const state = useWorkspace()
const options = ref([])
const choice = ref('')
const challenge = ref(null)
const code = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function run(action) {
  busy.value = true
  error.value = ''
  try {
    await action()
  } catch (reason) {
    error.value = errorText(reason)
  } finally {
    busy.value = false
  }
}

onMounted(() => run(async () => {
  options.value = (await api('/session/bot')).map(bot => ({
    ...bot,
    value: bot.provider + ':' + bot.username,
    label: (bot.provider === 'telegram' ? 'Telegram' : 'MAX') + ' · @' + bot.username,
  }))
  choice.value = options.value[0]?.value || ''
}))

function submit() {
  if (busy.value) return
  run(async () => {
    if (!challenge.value) {
      const { provider, username } = options.value.find(item => item.value === choice.value)
      challenge.value = await api('/session/bot', {
        method: 'POST',
        body: { provider, username, kind: props.client ? 'client' : 'staff', recovery: props.recovery },
      })
      return
    }
    const body = { proof: challenge.value.proof, code: code.value }
    if (props.recovery) body.password = password.value
    await state.enter(await api('/session/bot/finish', { method: 'POST', body }))
  })
}

function reset() {
  challenge.value = null
  code.value = ''
  password.value = ''
  error.value = ''
}
</script>

<template>
  <form class="form" @submit.prevent="submit">
    <h2>{{ recovery ? 'Восстановление пароля' : 'Вход через мессенджер' }}</h2>
    <Transition name="fade" mode="out-in">
      <div v-if="challenge" key="confirmation" class="form">
        <p>Откройте бота и перенесите код из личного чата в это окно.</p>
        <a
          class="secondary"
          :href="challenge.url"
          target="_blank"
          rel="noopener noreferrer"
        >Открыть бота</a>
        <label>Код из бота
          <input
            v-model.trim="code"
            autocomplete="one-time-code"
            spellcheck="false"
            maxlength="32"
            required
          >
        </label>
        <label v-if="recovery">Новый пароль
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            minlength="12"
            maxlength="256"
            required
          >
        </label>
        <button class="primary" :disabled="busy">{{ recovery ? 'Установить пароль и войти' : 'Войти' }}</button>
        <button
          type="button"
          class="link"
          :disabled="busy"
          @click="reset"
        >
          Запросить новый код
        </button>
      </div>
      <div v-else key="start" class="form">
        <template v-if="options.length">
          <p>Выберите бота, который уже привязан к вашему аккаунту.</p>
          <ChoiceMenu v-model="choice" label="Мессенджер" :options="options" />
          <button class="primary" :disabled="busy || !choice">Получить код</button>
        </template>
        <p v-else-if="!busy && !error" class="muted">Школа пока не настроила ботов для входа.</p>
      </div>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </form>
</template>
