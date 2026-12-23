<script setup>
import { computed, onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatMoney, moneyInput, parseMoney } from '../shared/money.js'

const props = defineProps({ booking: { type: Object, required: true } })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const people = ref([])
const ready = ref(false)
const version = ref(props.booking.version)
const canPrice = computed(() => state.can('prices.manage'))
const missing = computed(() => people.value.some(person => !person.savedStatus))
const invalidPrice = computed(() => people.value.some(person =>
  person.priceText.trim() && parseMoney(person.priceText) === null,
))
const options = [
  { value: 'attended', label: 'Пришёл' },
  { value: 'missed', label: 'Пропустил' },
  { value: 'excused', label: 'Отменено' },
]
const path = '/appointments/' + props.booking.id

function populate(data) {
  version.value = data.version
  people.value = data.participants.map(person => ({
    ...person,
    savedStatus: person.status,
    priceText: person.price == null ? '' : moneyInput(person.price),
  }))
  ready.value = true
}

onMounted(() => submit(async () => {
  populate(await state.request(path + '/attendance'))
}))

function save() {
  submit(async () => {
    const participants = people.value.filter(person => person.status).map(person => ({
      client_id: person.client_id,
      status: person.status,
      ...(canPrice.value && person.priceText.trim() && parseMoney(person.priceText) !== person.price
        ? { price: parseMoney(person.priceText) }
        : {}),
    }))
    const result = await state.request(path + '/attendance', {
      method: 'PUT',
      body: { version: version.value, participants },
    })
    populate(result)
    await state.load()
  })
}

function remind() {
  submit(async () => {
    await state.request(path + '/attendance-task?version=' + version.value, { method: 'POST' })
    state.close()
    await state.load()
  })
}
</script>

<template>
  <section class="attendance form" :class="{ 'has-missing': missing }">
    <h3>Посещаемость</h3>
    <p v-if="!ready && busy" class="muted">Загрузка…</p>
    <fieldset v-for="person in people" :key="person.client_id" class="attendance-person">
      <legend>{{ person.name }}</legend>
      <div class="attendance-options">
        <label v-for="option in options" :key="option.value" class="inline">
          <input
            v-model="person.status"
            type="radio"
            :name="person.client_id"
            :value="option.value"
          >
          {{ option.label }}
        </label>
      </div>
      <details v-if="canPrice" class="attendance-price">
        <summary>Дополнительно</summary>
        <label>Цена, ₽
          <input v-model="person.priceText" inputmode="decimal" placeholder="Указать цену">
        </label>
      </details>
      <small v-if="person.misses" class="muted">Списан пропуск</small>
      <small v-else-if="person.charged" class="muted">Списано {{ formatMoney(person.charged) }}</small>
    </fieldset>
    <button
      v-if="ready"
      type="button"
      class="primary"
      :disabled="busy || invalidPrice || !people.some(person => person.status)"
      @click="save"
    >
      Сохранить посещаемость
    </button>
    <button
      v-if="missing"
      type="button"
      class="link"
      :disabled="busy"
      @click="remind"
    >
      Добавить в мои задачи
    </button>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </section>
</template>

<style lang="stylus" scoped>
.attendance
  border 1px solid var(--line)
  border-radius 12px
  padding 12px

  &.has-missing
    border-color var(--accent)
    background var(--warm-hover)

.attendance-person > legend
  margin-bottom 5px

.attendance-options
  display flex
  flex-wrap wrap
  column-gap 12px
  row-gap 6px

.attendance-price
  font-size 12px
  margin-top 5px
  color var(--muted)

  summary
    cursor pointer
</style>
