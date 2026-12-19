<script setup>
import { computed, reactive, ref } from 'vue'
import { Trash2, Plus, UserRound } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { shortTime } from '../shared/time.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const original = state.modal.data
const teachers = computed(() => state.employees.filter(person => person.bookable))
const form = reactive({
  employee_id: original.employee_id || teachers.value[0]?.id || '',
  day: original.day || state.day,
  start: shortTime(original.start) || '10:00',
  end: shortTime(original.end) || '11:00',
  subject: original.subject || '',
  client_ids: [...(original.client_ids || [])],
  capacity: original.capacity ?? '',
})
const teacher = computed(() => state.employee(form.employee_id))
const inherited = computed(() => teacher.value?.capacity ?? state.session.default_capacity)
const effective = computed(() => form.capacity === '' ? inherited.value : Number(form.capacity))
const search = ref('')
const confirmCancel = ref(false)
const filtered = computed(() => state.clients.filter(person =>
  person.name.toLowerCase().includes(search.value.trim().toLowerCase()),
))

function save() {
  submit(async () => {
    const body = {
      ...form,
      capacity: form.capacity === '' ? null : Number(form.capacity),
      subject: form.subject.trim() || teacher.value?.position || 'Занятие',
    }
    const path = original.id ? '/appointments/' + original.id : '/appointments'
    if (original.id) body.version = original.version
    await state.request(path, { method: original.id ? 'PUT' : 'POST', body })
    await state.navigate('/')
    await state.load(form.day)
  })
}

function remove() {
  submit(async () => {
    await state.request('/appointments/' + original.id + '?version=' + original.version, { method: 'DELETE' })
    state.close()
    await state.load()
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <div v-if="!original.id" class="tabs">
      <button type="button" class="chosen">Занятие</button>
      <button type="button" @click="state.open('task', form)">Задача</button>
    </div>
    <label>Педагог
      <select v-model="form.employee_id" required>
        <option v-for="person in teachers" :key="person.id" :value="person.id">{{ person.name }} · {{ person.position }}</option>
      </select>
    </label>
    <div class="fields date-fields">
      <label>Дата<input v-model="form.day" type="date" required></label>
      <label>Начало<input v-model="form.start" type="time" required></label>
      <label>Конец<input v-model="form.end" type="time" required></label>
    </div>
    <label>Название занятия
      <input v-model="form.subject" maxlength="120" :placeholder="teacher?.position || 'Занятие'">
    </label>
    <div class="capacity-field">
      <label>Лимит на это занятие
        <input
          v-model="form.capacity"
          type="number"
          min="1"
          step="1"
          max="2147483647"
          :placeholder="'По умолчанию · ' + inherited"
        >
      </label>
      <button
        type="button"
        class="secondary"
        :aria-pressed="form.capacity === 1"
        @click="form.capacity = form.capacity === 1 ? '' : 1"
      >
        <UserRound :size="16" /> Индивидуальное
      </button>
    </div>

    <fieldset class="participants">
      <legend>Клиенты · {{ form.client_ids.length }} из {{ effective }}</legend>
      <input
        v-model="search"
        type="search"
        placeholder="Найти клиента"
        aria-label="Найти клиента"
      >
      <div class="participant-list">
        <label v-for="person in filtered" :key="person.id">
          <input
            v-model="form.client_ids"
            type="checkbox"
            :value="person.id"
            :disabled="form.client_ids.length >= effective && !form.client_ids.includes(person.id)"
          >
          {{ person.name }}
        </label>
        <p v-if="!filtered.length" class="muted">Клиентов не найдено</p>
      </div>
      <button
        v-if="state.can('clients.write')"
        type="button"
        class="link"
        @click="state.open('client', { booking: { ...original, ...form } })"
      >
        <Plus :size="16" /> Создать клиента
      </button>
    </fieldset>
    <p v-if="form.client_ids.length > effective" role="alert" class="alert">Участников больше лимита. Измените лимит или состав занятия.</p>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div v-if="confirmCancel" class="actions">
      Отменить запись?
      <button type="button" class="secondary" @click="confirmCancel = false">Нет</button>
      <button
        type="button"
        class="danger"
        :disabled="busy"
        @click="remove"
      >
        Да, отменить
      </button>
    </div>
    <div v-else class="actions">
      <button
        v-if="original.id"
        type="button"
        class="icon delete"
        title="Отменить запись"
        aria-label="Отменить запись"
        @click="confirmCancel = true"
      >
        <Trash2 />
      </button>
      <button type="button" class="secondary" @click="state.close()">Закрыть</button>
      <button class="primary" :disabled="busy || !form.client_ids.length || form.client_ids.length > effective">
        {{ original.id ? 'Сохранить' : 'Записать' }}
      </button>
    </div>
  </form>
</template>
