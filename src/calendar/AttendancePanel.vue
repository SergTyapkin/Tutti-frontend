<script setup>
import { computed, onMounted, ref } from 'vue'
import { Check, Settings } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatMoney, moneyInput, parseMoney } from '../shared/money.js'

const props = defineProps({ booking: { type: Object, required: true } })
const emit = defineEmits(['saved', 'completed', 'saving'])
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const people = ref([])
const ready = ref(false)
const version = ref(props.booking.version)
const priceEditor = ref(null)
const savingPerson = ref(null)
const canPrice = computed(() => state.can('prices.manage'))
const missing = computed(() => people.value.some(person => !person.savedStatus))
const options = [
  { value: 'attended', label: 'Пришёл' },
  { value: 'missed', label: 'Пропустил' },
  { value: 'excused', label: 'Отменено' },
]
const path = '/appointments/' + props.booking.id

function displayedPrice(person) {
  return person.price_override && person.price != null ? moneyInput(person.price) : ''
}

function populate(data, savedId = null) {
  const previous = new Map(people.value.map(person => [person.client_id, person]))
  version.value = data.version
  people.value = data.participants.map(person => {
    const draft = previous.get(person.client_id)
    const hasDraft = person.client_id !== savedId && draft && draft.priceText !== displayedPrice(draft)
    return {
      ...person,
      savedStatus: person.status,
      priceText: hasDraft ? draft.priceText : displayedPrice(person),
    }
  })
  ready.value = true
}

async function load() {
  populate(await state.request(path + '/attendance'))
}

onMounted(() => submit(load))

function invalidPrice(person) {
  return canPrice.value && !!person.priceText.trim() && parseMoney(person.priceText) === null
}

function changedPrice(person) {
  const price = canPrice.value ? parseMoney(person.priceText) : null
  return price != null && price !== person.price ? price : null
}

function save(person, status) {
  if (!status || busy.value || invalidPrice(person)) return
  const price = changedPrice(person)
  if (status === person.savedStatus && price === null) return

  const mark = { client_id: person.client_id, status, ...(price !== null && { price }) }
  const previousVersion = version.value
  const wasIncomplete = missing.value
  submit(async () => {
    savingPerson.value = person.client_id
    person.status = status
    emit('saving', true)
    try {
      const result = await state.request(path + '/attendance', {
        method: 'PUT',
        body: { version: previousVersion, participants: [mark] },
      })
      populate(result, person.client_id)
      emit('saved', { previousVersion, version: result.version, mark, pending: missing.value })
      if (wasIncomplete && !missing.value) emit('completed')
      if (state.session) void state.load()
    } catch (reason) {
      person.status = person.savedStatus
      if (reason.status === 409) {
        // Fetch the current version for the next attempt and retain unsaved price drafts.
        await load().catch(() => {})
      }
      throw reason
    } finally {
      savingPerson.value = null
      emit('saving', false)
    }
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
  <section class="attendance form" :class="{ 'has-missing': ready ? missing : booking.attendance_pending }">
    <h3>Посещение</h3>
    <p v-if="!ready && busy" class="muted">Загрузка…</p>
    <fieldset v-for="person in people" :key="person.client_id" class="attendance-person">
      <legend>{{ person.name }}</legend>
      <div class="attendance-controls">
        <div class="attendance-options">
          <label v-for="option in options" :key="option.value" :data-status="option.value">
            <input
              type="radio"
              :name="person.client_id"
              :value="option.value"
              :checked="person.status === option.value"
              :disabled="busy || invalidPrice(person)"
              class="sr-only"
              @change="save(person, option.value)"
            >
            {{ option.label }}
          </label>
        </div>
        <button
          v-if="canPrice"
          type="button"
          class="icon"
          :aria-label="'Цена занятия · ' + person.name"
          title="Цена за это занятие"
          :aria-expanded="priceEditor === person.client_id"
          :aria-controls="'attendance-price-' + person.client_id"
          :disabled="busy"
          @click="priceEditor = priceEditor === person.client_id ? null : person.client_id"
        >
          <Settings :size="17" />
        </button>
      </div>
      <Transition name="fade">
        <div v-if="canPrice && priceEditor === person.client_id" :id="'attendance-price-' + person.client_id">
          <div class="attendance-price">
            <input
              v-model="person.priceText"
              inputmode="decimal"
              placeholder="Указать цену за это занятие"
              aria-label="Указать цену за это занятие"
              :aria-invalid="invalidPrice(person)"
              :disabled="busy"
              @keydown.enter.prevent.stop="save(person, person.savedStatus)"
            >
            <button
              v-if="person.savedStatus && changedPrice(person) !== null"
              type="button"
              class="icon"
              aria-label="Сохранить цену занятия"
              title="Сохранить цену занятия"
              :disabled="busy"
              @click="save(person, person.savedStatus)"
            >
              <Check :size="17" />
            </button>
          </div>
        </div>
      </Transition>
      <small v-if="invalidPrice(person)" class="alert" role="alert">Укажите корректную цену.</small>
      <small v-if="savingPerson === person.client_id" class="muted" role="status">Сохранение…</small>
      <small v-else-if="person.misses" class="muted">Списан пропуск</small>
      <small v-else-if="person.charged" class="muted">Списано {{ formatMoney(person.charged) }}</small>
    </fieldset>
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

.attendance-controls
  display flex
  align-items center
  gap 6px

.attendance-options
  display grid
  flex 1
  min-width 0
  grid-template-columns repeat(3, minmax(0, 1fr))
  border 1px solid var(--line)
  border-radius 8px
  overflow hidden

  label
    display grid
    place-items center
    text-align center
    padding 8px 3px
    cursor pointer
    transition background-color .15s, color .15s

    & + label
      border-left 1px solid var(--line)

    &:has(:checked)
      background var(--neutral-tint)
      font-weight 700

    &:has(:checked)[data-status='attended']
      color var(--success)

    &:has(:checked)[data-status='missed']
      color var(--danger-text)

    &:has(:checked)[data-status='excused']
      color var(--text)

    &:has(:focus-visible)
      outline 2px solid var(--accent)
      outline-offset -2px

    &:has(:disabled)
      cursor default

.attendance-price
  display flex
  align-items center
  gap 6px
  margin-top 5px

  input
    min-width 0
    flex 1

  button
    color var(--success)
</style>
