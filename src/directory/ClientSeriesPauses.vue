<script setup>
import { onMounted, ref } from 'vue'
import DateRangePicker from '../calendar/DateRangePicker.vue'
import { formatDay } from '../shared/time.js'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const props = defineProps({ clientId: { type: String, required: true } })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const path = '/clients/' + props.clientId + '/series-pauses'
const range = ref(null)
const items = ref([])

async function load() {
  items.value = await state.request(path)
}

onMounted(() => submit(load))

function save() {
  submit(async () => {
    await state.request(path, { method: 'POST', body: range.value })
    range.value = null
    await Promise.all([load(), state.load()])
  })
}

function resume(item) {
  submit(async () => {
    await state.request(path + '/' + item.id + '/resume', { method: 'POST' })
    await Promise.all([load(), state.load()])
  })
}
</script>

<template>
  <section class="form">
    <h3>Пауза в регулярных занятиях</h3>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <ul v-if="items.length" class="results">
      <li v-for="item in items" :key="item.id" class="result">
        <span>{{ formatDay(item.first_day) }} — {{ formatDay(item.last_day) }}</span>
        <small v-if="item.resumed_at">Возобновлено</small>
        <small v-else-if="item.last_day < state.today">Завершена</small>
        <button
          v-else
          class="link"
          :disabled="busy"
          @click="resume(item)"
        >
          Возобновить раньше
        </button>
      </li>
    </ul>
    <Transition name="fade" mode="out-in">
      <form v-if="range" class="form" @submit.prevent="save">
        <DateRangePicker
          v-model="range"
          :today="state.today"
          :periods="items.filter(item => !item.resumed_at)"
          :disabled="busy"
        />
        <div class="actions">
          <button
            type="button"
            class="secondary"
            :disabled="busy"
            @click="range = null"
          >
            Отмена
          </button>
          <button class="primary" :disabled="busy || !range.first_day || !range.last_day">Поставить на паузу</button>
        </div>
      </form>
      <button
        v-else
        class="secondary"
        :disabled="busy"
        @click="range = { first_day: '', last_day: '' }"
      >
        Выбрать период паузы
      </button>
    </Transition>
  </section>
</template>
