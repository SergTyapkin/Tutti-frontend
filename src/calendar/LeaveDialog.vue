<script setup>
import { computed, onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { formatDay, shortTime } from '../shared/time.js'
import DateRangePicker from './DateRangePicker.vue'
import { openBooking } from './openBooking.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const { employee, dates } = state.modal.data
const path = '/employees/' + employee.id + '/leave'
const periods = ref([])
const review = ref(null)
const deleting = ref(null)
const taskResult = ref(null)
const form = ref(dates ? { ...dates } : { first_day: '', last_day: '' })
const valid = computed(() => !!form.value.first_day && form.value.last_day >= form.value.first_day)

async function loadPeriods() {
  periods.value = await state.request(path)
}

async function loadPreview() {
  taskResult.value = null
  review.value = await state.request(path + '/preview', { method: 'POST', body: form.value })
}

onMounted(() => submit(async () => {
  await loadPeriods()
  if (dates) await loadPreview()
}))

function preview() {
  if (valid.value) submit(loadPreview)
}

function addTasks() {
  submit(async () => {
    const result = await state.request(path + '/tasks', { method: 'POST', body: form.value })
    taskResult.value = result.count
    await state.load()
  })
}

function save() {
  submit(async () => {
    try {
      await state.request(path, { method: 'POST', body: form.value })
    } catch (reason) {
      if (reason.status === 409) await loadPreview()
      throw reason
    }
    review.value = null
    form.value = { first_day: '', last_day: '' }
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
    openBooking(state, item, { type: 'leave', data: { employee, dates: { ...form.value } } })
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
      <DateRangePicker
        v-model="form"
        :today="state.today"
        :periods="periods"
        :disabled="busy"
        @update:model-value="review = null"
      />
      <button class="secondary" :disabled="!valid || busy">Проверить наличие занятий</button>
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
          <button
            v-if="state.can('calendar.write')"
            type="button"
            class="secondary"
            :disabled="busy"
            @click="addTasks"
          >
            Добавить в мои задачи
          </button>
          <p v-if="taskResult !== null" class="muted" role="status">
            {{ taskResult ? 'Задач добавлено · ' + taskResult : 'Новых задач для этого периода нет.' }}
          </p>
        </template>
        <template v-else>
          <p class="muted">Затронутых записей нет.</p>
          <button
            type="button"
            class="primary"
            :disabled="busy || !valid"
            @click="save"
          >
            Добавить отпуск
          </button>
        </template>
      </section>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </div>
</template>
