<script setup>
import { computed, reactive } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { ApiError } from '../shared/api.js'
import { shortTime } from '../shared/time.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import { openBooking } from '../calendar/openBooking.js'

import DeadlinePicker from './DeadlinePicker.vue'

const state = useWorkspace()
const { busy, error, submit } = useSubmission()
const original = state.modal.data
const assignees = computed(() => state.employees
  .filter(person => person.active)
  .map(person => ({ value: person.id, label: [person.name, person.position].filter(Boolean).join(' · ') })),
)
const editable = original.editable !== false
const form = reactive({
  title: original.title || '',
  description: original.description || '',
  assignee_id: original.assignee_id || state.session.employee.id,
  due_date: original.due_date || '',
  due_time: shortTime(original.due_time),
  completed: original.completed || false,
})

function setDeadline(date, time) {
  form.due_date = date
  form.due_time = time
}

function showLesson() {
  return openBooking(state, { id: original.linked_appointment_id, day: original.linked_day })
}

function save() {
  submit(async () => {
    const body = {
      ...form,
      due_date: form.due_date || null,
      due_time: form.due_date && form.due_time ? form.due_time : null,
    }
    if (original.id) body.version = original.version
    const path = original.id ? '/tasks/' + original.id : '/tasks'
    if (original.id && state.pendingTasks.has(original.id)) {
      throw new ApiError(409, 'Дождитесь сохранения задачи.')
    }
    if (original.id && form.completed !== original.completed) {
      if (!navigator.onLine) throw new ApiError(0, 'Нет подключения к интернету. Статус задачи не изменён.')
      state.close()
      void state.updateTask(original, body)
      return
    }
    await state.request(path, { method: original.id ? 'PUT' : 'POST', body })
    await state.load()
    if (!original.id && form.assignee_id !== state.session?.employee.id) {
      state.showEmployeeTasks(form.assignee_id)
    } else {
      state.close()
    }
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <fieldset class="form" :disabled="!editable">
      <label>Название<input
        v-model.trim="form.title"
        :readonly="!!original.source"
        required
        maxlength="120"
        autofocus
      ></label>
      <label>Описание<textarea v-model="form.description" rows="3" maxlength="4000" /></label>
      <div class="field">
        Исполнитель
        <ChoiceMenu
          v-model="form.assignee_id"
          label="Исполнитель"
          :disabled="!editable"
          :options="assignees"
        />
      </div>
      <DeadlinePicker
        :date="form.due_date"
        :time="form.due_time"
        :disabled="!editable"
        @save="setDeadline"
      />
      <label v-if="original.id" class="inline"><input v-model="form.completed" type="checkbox"> Выполнена</label>
    </fieldset>
    <button
      v-if="original.linked_appointment_id && state.can('calendar.write')"
      type="button"
      class="link"
      @click="showLesson"
    >
      Открыть занятие
    </button>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div class="actions">
      <button type="button" class="secondary" @click="state.close()">Закрыть</button>
      <button v-if="editable" class="primary" :disabled="busy || !form.title">{{ original.id ? 'Сохранить' : 'Добавить' }}</button>
    </div>
  </form>
</template>
