<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatDay, shortTime } from '../shared/time.js'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import { openBooking } from './openBooking.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const { employee, dates } = state.modal.data
const path = '/employees/' + employee.id + '/leave'
const periods = ref([])
const review = ref(null)
const deleting = ref(null)
const form = reactive(dates ? { ...dates } : { first_day: state.today, last_day: state.today })
const valid = computed(() => !!form.first_day && form.last_day >= form.first_day)

async function loadPeriods() {
  periods.value = await state.request(path)
}

async function loadPreview() {
  review.value = await state.request(path + '/preview', { method: 'POST', body: { ...form } })
}

onMounted(() => submit(async () => {
  await loadPeriods()
  if (dates) await loadPreview()
}))

function choose(key, day) {
  form[key] = day
  review.value = null
}

function preview() {
  submit(loadPreview)
}

function save() {
  submit(async () => {
    try {
      await state.request(path, { method: 'POST', body: { ...form } })
    } catch (reason) {
      if (reason.status === 409) await loadPreview()
      throw reason
    }
    review.value = null
    await loadPeriods()
    await state.load()
  })
}

function remove(period) {
  submit(async () => {
    await state.request(path + '/' + period.id, { method: 'DELETE' })
    deleting.value = null
    await loadPeriods()
    await state.load()
  })
}

function visit(item) {
  if (item.id && state.can('calendar.write')) {
    openBooking(state, item, { type: 'leave', data: { employee, dates: { ...form } } })
  }
}
</script>

<template>
  <div class="form">
    <ul v-if="periods.length" class="results calendar-occurrences">
      <li v-for="period in periods" :key="period.id" class="result">
        <span>{{ formatDay(period.first_day, { dateStyle: 'medium' }) }} — {{ formatDay(period.last_day, { dateStyle: 'medium' }) }}</span>
        <button
          v-if="deleting !== period.id"
          type="button"
          class="link"
          :disabled="busy"
          @click="deleting = period.id"
        >
          Убрать
        </button>
        <template v-else>
          <button type="button" class="link" @click="deleting = null">Нет</button>
          <button
            type="button"
            class="link"
            :disabled="busy"
            @click="remove(period)"
          >
            Да, убрать
          </button>
        </template>
      </li>
    </ul>
    <form class="form" @submit.prevent="preview">
      <div class="fields">
        <div class="field booking-picker">
          Первый день
          <DeadlinePicker
            mode="date"
            field="Первый день"
            :date="form.first_day"
            :disabled="busy"
            @save="choose('first_day', $event)"
          />
        </div>
        <div class="field booking-picker">
          Последний день
          <DeadlinePicker
            mode="date"
            field="Последний день"
            :date="form.last_day"
            :disabled="busy"
            @save="choose('last_day', $event)"
          />
        </div>
      </div>
      <button class="secondary" :disabled="!valid || busy">Проверить записи</button>
    </form>

    <Transition name="fade">
      <section v-if="review" class="form">
        <template v-if="review.length">
          <p>Перед сохранением перенесите или отмените затронутые записи.</p>
          <ul class="results calendar-occurrences">
            <li v-for="(item, index) in review" :key="item.id || index">
              <button
                type="button"
                class="result"
                :disabled="!item.id || !state.can('calendar.write')"
                @click="visit(item)"
              >
                <span>{{ item.subject }}</span>
                <small>{{ formatDay(item.day) }}, {{ shortTime(item.start) }}–{{ shortTime(item.end) }}</small>
              </button>
            </li>
          </ul>
        </template>
        <template v-else>
          <p class="muted">Затронутых записей нет.</p>
          <button
            type="button"
            class="primary"
            :disabled="busy || !valid"
            @click="save"
          >
            Сохранить отпуск
          </button>
        </template>
      </section>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </div>
</template>
