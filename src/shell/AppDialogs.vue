<script setup>
import { onMounted, useTemplateRef } from 'vue'
import { X } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import BookingForm from '../calendar/BookingForm.vue'
import TaskForm from '../tasks/TaskForm.vue'
import CapacityForm from '../directory/CapacityForm.vue'
import ClientForm from '../directory/ClientForm.vue'
import EmployeeForm from '../directory/EmployeeForm.vue'
import AccountPanel from './AccountPanel.vue'
import SearchPanel from './SearchPanel.vue'

const state = useWorkspace()
const dialog = useTemplateRef('dialog')
const { type, data } = state.modal
const dialogs = {
  booking: [data.id ? 'Изменить запись' : 'Новая запись', BookingForm],
  task: [data.id ? 'Задача' : 'Новая задача', TaskForm],
  capacity: ['Лимиты занятий', CapacityForm],
  client: ['Новый клиент', ClientForm],
  clientInfo: [data.name, SearchPanel],
  account: ['Мой аккаунт', AccountPanel],
  switch: ['Сменить сотрудника', AccountPanel],
  employee: [data.name, AccountPanel],
  newEmployee: ['Новый сотрудник', EmployeeForm],
  search: ['Поиск по Tutti', SearchPanel],
}
const [title, component] = dialogs[type]

onMounted(() => dialog.value.showModal())
</script>

<template>
  <dialog
    ref="dialog"
    class="dialog"
    aria-labelledby="modal-heading"
    @cancel.prevent="state.close()"
  >
    <header>
      <h2 id="modal-heading">{{ title }}</h2>
      <button aria-label="Закрыть" class="icon" @click="state.close()"><X /></button>
    </header>
    <component :is="component" />
  </dialog>
</template>
