<script setup>
import { defineAsyncComponent, onMounted, useTemplateRef } from 'vue'
import { X } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import BookingForm from '../calendar/BookingForm.vue'
import LeaveDialog from '../calendar/LeaveDialog.vue'
import SeriesDialog from '../calendar/SeriesDialog.vue'
import LessonReviews from '../calendar/LessonReviews.vue'
import TaskForm from '../tasks/TaskForm.vue'
import CapacityForm from '../directory/CapacityForm.vue'
import ClientForm from '../directory/ClientForm.vue'
import ClientGroups from '../directory/ClientGroups.vue'
import ClientTopUp from '../directory/ClientTopUp.vue'
import EmployeeForm from '../directory/EmployeeForm.vue'
import AccountPanel from './AccountPanel.vue'
import SearchPanel from './SearchPanel.vue'

import PhoneDialog from '../account/PhoneDialog.vue'
import BookingPolicyForm from '../account/BookingPolicyForm.vue'
import SkillLevels from '../account/SkillLevels.vue'
import SubjectSettings from '../account/SubjectSettings.vue'

const state = useWorkspace()
const PayrollPage = defineAsyncComponent(() => import('../finance/PayrollPage.vue'))
const dialog = useTemplateRef('dialog')
const { type, data } = state.modal
const dialogs = {
  booking: [data.id ? 'Изменить запись' : 'Новая запись', BookingForm],
  leave: ['Отпуска сотрудника · ' + data.employee?.name, LeaveDialog],
  series: ['Занятия серии', SeriesDialog],
  reviews: ['Отзывы о занятиях', LessonReviews],
  task: [data.id ? 'Задача' : 'Новая задача', TaskForm],
  capacity: ['Лимиты занятий', CapacityForm],
  bookingPolicy: ['Правила самостоятельной записи', BookingPolicyForm],
  skillLevels: ['Уровни подготовки', SkillLevels],
  subjects: ['Направления занятий', SubjectSettings],
  employeePayroll: ['Зарплата · ' + data.name, PayrollPage],
  client: ['Новый клиент', ClientForm],
  clientGroups: ['Группы клиентов', ClientGroups],
  editClient: ['Изменить клиента', ClientForm],
  topUp: ['Пополнить баланс · ' + data.client?.name, ClientTopUp],
  editEmployee: ['Изменить данные', EmployeeForm],
  clientInfo: [data.name, SearchPanel],
  verifyPhone: [data.provider ? 'Привязать мессенджер' : 'Изменить телефон', PhoneDialog],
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
    <header v-if="type !== 'booking'">
      <h2 id="modal-heading">{{ title }}</h2>
      <button aria-label="Закрыть" class="icon" @click="state.close()"><X /></button>
    </header>
    <component :is="component" />
  </dialog>
</template>
