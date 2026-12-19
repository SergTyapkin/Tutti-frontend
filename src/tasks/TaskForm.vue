<script setup>
import { reactive } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { shortTime } from '../shared/time.js'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const original = state.modal.data
const editable = original.editable !== false
const form = reactive({
  title: original.title || '',
  description: original.description || '',
  assignee_id: original.assignee_id || original.employee_id || state.session.employee.id,
  due_date: original.due_date || original.day || '',
  due_time: shortTime(original.due_time || original.start),
  completed: original.completed || false,
})

function save() {
  submit(async () => {
    const body = {
      ...form,
      due_date: form.due_date || null,
      due_time: form.due_date && form.due_time ? form.due_time : null,
    }
    if (original.id) body.version = original.version
    const path = original.id ? '/tasks/' + original.id : '/tasks'
    await state.request(path, { method: original.id ? 'PUT' : 'POST', body })
    state.close()
    await state.load()
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <fieldset class="form" :disabled="!editable">
      <label>Название<input
        v-model.trim="form.title"
        required
        maxlength="120"
        autofocus
      ></label>
      <label>Описание<textarea v-model="form.description" rows="3" maxlength="4000" /></label>
      <label>Исполнитель
        <select v-model="form.assignee_id">
          <option v-for="person in state.employees" :key="person.id" :value="person.id">{{ person.name }}</option>
        </select>
      </label>
      <div class="fields">
        <label>Срок<input v-model="form.due_date" type="date"></label>
        <label>Время<input v-model="form.due_time" type="time" :disabled="!form.due_date"></label>
      </div>
      <label v-if="original.id" class="inline"><input v-model="form.completed" type="checkbox"> Выполнена</label>
    </fieldset>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div class="actions">
      <button type="button" class="secondary" @click="state.close()">Закрыть</button>
      <button v-if="editable" class="primary" :disabled="busy || !form.title">{{ original.id ? 'Сохранить' : 'Добавить' }}</button>
    </div>
  </form>
</template>
