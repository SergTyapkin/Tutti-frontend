<script setup>
import { computed, onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import BalanceFields from './BalanceFields.vue'
import ShareLink from '../shared/ShareLink.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import { moneyInput, parseMoney } from '../shared/money.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const client = state.modal.data
const name = ref(client.name || '')
const phone = ref(client.phone || '')
const comment = ref(client.comment || '')
const booking = state.modal.data.booking
const created = ref(null)
const includeBalance = ref(false)
const topUp = ref(null)
const lessonPrice = ref('')
const canPrice = state.can('prices.manage')
const priceReady = ref(!client.id || !canPrice)
const skills = ref({ ...client.skills })
const levels = ref(null)
const subjects = computed(() => {
  const entries = new Map(state.employees.flatMap(person => person.instruments)
    .map(name => [name.trim().toLowerCase(), name]))
  for (const key of Object.keys(skills.value)) if (!entries.has(key)) entries.set(key, key)
  return [...entries]
})
const levelOptions = computed(() => [
  { value: '', label: 'Без уровня' },
  ...Object.entries(levels.value || {}).map(([value, label]) => ({ value, label })),
])

onMounted(() => {
  submit(async () => {
    if (state.can('clients.read')) levels.value = await state.request('/skill-levels')
    if (!priceReady.value) {
      const { price } = await state.request('/clients/' + client.id + '/balance')
      lessonPrice.value = price == null ? '' : moneyInput(price)
      priceReady.value = true
    }
  })
})

function save() {
  if (includeBalance.value && !topUp.value) return
  submit(async () => {
    const body = { name: name.value }
    if (levels.value) {
      body.skills = Object.fromEntries(Object.entries(skills.value).filter(([, value]) => value))
    }
    if (!client.active) body.phone = phone.value || null
    if (state.scope('team.manage') === 'organization') body.comment = comment.value || null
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
    if (booking && saved.invitation) {
      created.value = saved
    } else {
      state.open('clientInfo', saved)
    }
  })
}

function continueBooking() {
  state.open('booking', { ...booking, client_ids: [...booking.client_ids, created.value.id] })
}
</script>

<template>
  <section v-if="created" class="form">
    <h3>Приглашение для {{ created.name }}</h3>
    <p class="muted">Передайте ученику ссылку или QR-код для активации кабинета.</p>
    <ShareLink :url="created.invitation" />
    <button class="primary" @click="continueBooking">Продолжить запись</button>
  </section>
  <form v-else class="form" @submit.prevent="save">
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
      :readonly="client.active"
    ></label>
    <label v-if="state.scope('team.manage') === 'organization'">Комментарий для администраторов
      <textarea v-model.trim="comment" rows="3" maxlength="4000" />
    </label>
    <fieldset v-if="levelOptions.length > 1 && subjects.length" class="form">
      <legend>Уровень по предмету</legend>
      <label v-for="[key, label] in subjects" :key="key">
        {{ label }}
        <ChoiceMenu
          :model-value="skills[key] || ''"
          :label="label"
          :options="levelOptions"
          @update:model-value="skills[key] = $event"
        />
      </label>
    </fieldset>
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
        {{ client.id ? 'Сохранить' : '+ ученик' }}
      </button>
    </div>
  </form>
</template>
