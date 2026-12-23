<script setup>
import { onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import BalanceFields from './BalanceFields.vue'
import { moneyInput, parseMoney } from '../shared/money.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const client = state.modal.data
const name = ref(client.name || '')
const phone = ref(client.phone || '')
const keywords = ref(client.keywords || '')
const comment = ref(client.comment || '')
const booking = state.modal.data.booking
const includeBalance = ref(false)
const topUp = ref(null)
const lessonPrice = ref('')
const canPrice = state.can('prices.manage')
const priceReady = ref(!client.id || !canPrice)

onMounted(() => {
  if (!priceReady.value) {
    submit(async () => {
      const { price } = await state.request('/clients/' + client.id + '/balance')
      lessonPrice.value = price == null ? '' : moneyInput(price)
      priceReady.value = true
    })
  }
})

function save() {
  if (includeBalance.value && !topUp.value) return
  submit(async () => {
    const body = { name: name.value, phone: phone.value || null, keywords: keywords.value || null }
    if (state.can('team.manage')) body.comment = comment.value || null
    if (canPrice && priceReady.value) {
      const value = lessonPrice.value.trim()
      if (value && parseMoney(value) === null) throw new Error('Проверьте цену')
      body.lesson_price = value ? parseMoney(value) : null
    }
    if (client.id) body.version = client.version
    else if (includeBalance.value) body.initial_top_up = topUp.value
    const saved = await state.request(client.id ? '/clients/' + client.id : '/clients', {
      method: client.id ? 'PUT' : 'POST',
      body,
    })
    await state.load()
    if (booking) {
      state.open('booking', { ...booking, client_ids: [...booking.client_ids, saved.id] })
    } else {
      state.open('clientInfo', saved)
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
    <label>Ключевые слова <input v-model.trim="keywords" maxlength="500"></label>
    <label v-if="state.can('team.manage')">Комментарий для администраторов
      <textarea v-model.trim="comment" rows="3" maxlength="4000" />
    </label>
    <label v-if="canPrice">Стоимость занятия, ₽
      <input
        v-model="lessonPrice"
        inputmode="decimal"
        :disabled="!priceReady"
        placeholder="Не задана"
      >
    </label>
    <template v-if="!client.id && state.can('balances.write')">
      <label class="inline"><input v-model="includeBalance" type="checkbox"> Задать начальный баланс</label>
      <Transition name="fade">
        <BalanceFields v-if="includeBalance" v-model="topUp" />
      </Transition>
    </template>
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
      <button
        class="primary"
        :disabled="busy || !name || (includeBalance && !topUp) || (!!lessonPrice && parseMoney(lessonPrice) === null)"
      >
        {{ client.id ? 'Сохранить' : 'Создать' }}
      </button>
    </div>
  </form>
</template>
