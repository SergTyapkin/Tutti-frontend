<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { onBeforeUnmount, ref } from 'vue'
import { ExternalLink, CheckCircle2 } from '@lucide/vue'
import { api, errorText } from '../shared/api.js'

const props = defineProps({
  invitation: { type: String, default: '' },
  initialPhone: { type: String, default: '' },
  fixedPhone: Boolean,
  providers: { type: Array, required: true },
})
const emit = defineEmits(['verified'])
const phone = ref(props.initialPhone)
const password = ref('')
const error = ref('')
const pending = ref(false)
const challenge = ref(null)
const confirmed = ref(false)
let timer
let stopped = false

function reset() {
  clearTimeout(timer)
  challenge.value = null
  confirmed.value = false
  error.value = ''
  emit('verified', '')
}

async function check(proof) {
  if (stopped || challenge.value?.proof !== proof) return
  try {
    const status = await api('/verification/status', { method: 'POST', body: { proof } })
    if (stopped || challenge.value?.proof !== proof) return
    if (status.verified) {
      confirmed.value = true
      emit('verified', proof)
    } else {
      timer = setTimeout(() => check(proof), 2000)
    }
  } catch (reason) {
    if (challenge.value?.proof === proof) error.value = errorText(reason)
  }
}

async function begin(provider) {
  pending.value = true
  error.value = ''
  const body = { provider, phone: phone.value }
  if (props.invitation) body.token = props.invitation
  else body.current_password = password.value

  try {
    challenge.value = await api(props.invitation ? '/invitations/verify' : '/account/verify', { method: 'POST', body })
    password.value = ''
    await check(challenge.value.proof)
  } catch (reason) {
    error.value = errorText(reason)
  } finally {
    pending.value = false
  }
}

onBeforeUnmount(() => {
  stopped = true
  clearTimeout(timer)
})
</script>

<template>
  <div class="form">
    <label>Телефон
      <input
        v-model.trim="phone"
        type="tel"
        autocomplete="tel"
        placeholder="+7 900 000-00-00"
        :disabled="fixedPhone || !!challenge || pending"
        required
      >
    </label>
    <template v-if="!challenge">
      <label v-if="!invitation">Текущий пароль
        <input v-model="password" type="password" autocomplete="current-password">
      </label>
      <p class="muted">Подтвердите номер в одном из ботов. Он будет привязан к вашему аккаунту.</p>
      <div class="bot-actions">
        <button
          v-for="provider in providers"
          :key="provider"
          class="secondary"
          type="button"
          :disabled="pending || !phone || (!invitation && !password) || !providers.includes(provider)"
          @click="begin(provider)"
        >
          {{ provider === 'telegram' ? 'Telegram' : 'MAX' }}
        </button>
      </div>
      <p v-if="!providers.length" class="alert">Боты ещё не подключены. Обратитесь к администратору Tutti.</p>
    </template>
    <template v-else>
      <p v-if="confirmed" class="success"><CheckCircle2 :size="18" /> Телефон подтверждён</p>
      <template v-else>
        <a
          class="primary"
          :href="challenge.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          Открыть бота <ExternalLink :size="16" />
        </a>
        <p class="muted">Нажмите «Старт», отправьте боту свой контакт кнопкой «Поделиться номером» и вернитесь сюда. Номер должен совпадать с указанным выше. Запрос действует 10 минут.</p>
      </template>
      <ActionIcon label="Изменить номер или мессенджер" @click="reset" />
    </template>
    <p v-if="error" role="alert" class="alert">{{ error }}</p>
  </div>
</template>
