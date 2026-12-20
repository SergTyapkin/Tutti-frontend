<script setup>
import { reactive, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const teachers = state.employees.filter(person => person.active && person.bookable)
const defaultCapacity = ref(state.session.default_capacity)
const limits = reactive(Object.fromEntries(teachers.map(person => [person.id, person.capacity ?? ''])))

function save() {
  submit(async () => {
    const overrides = Object.entries(limits).map(([id, value]) => [id, value === '' ? null : value])
    const result = await state.request('/capacity', {
      method: 'PUT',
      body: { default_capacity: defaultCapacity.value, teachers: Object.fromEntries(overrides) },
    })
    state.session.default_capacity = result.default_capacity
    state.close()
    await state.load()
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <label>Стандартный лимит учеников на занятии
      <input
        v-model="defaultCapacity"
        type="number"
        min="1"
        max="2147483647"
        required
      >
    </label>
    <p class="muted">Оставьте поле педагога пустым для общего лимита. В самой записи можно указать отдельный лимит.</p>
    <label v-for="person in teachers" :key="person.id">{{ person.name }}
      <input
        v-model="limits[person.id]"
        type="number"
        min="1"
        max="2147483647"
        :placeholder="'Общий · ' + defaultCapacity"
      >
    </label>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy">Сохранить</button>
  </form>
</template>
