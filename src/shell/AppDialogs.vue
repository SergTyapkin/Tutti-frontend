<script setup>
import { defineAsyncComponent, onMounted, useTemplateRef } from 'vue'
import { X } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import ActionIcon from '../shared/ActionIcon.vue'
import BookingForm from '../calendar/BookingForm.vue'
import LeaveDialog from '../calendar/LeaveDialog.vue'
import SeriesDialog from '../calendar/SeriesDialog.vue'
import LessonReviews from '../calendar/LessonReviews.vue'
import TaskForm from '../tasks/TaskForm.vue'
import CapacityForm from '../directory/CapacityForm.vue'
import ClientForm from '../directory/ClientForm.vue'
import ClientGroups from '../directory/ClientGroups.vue'
import ClientTopUp from '../directory/ClientTopUp.vue'
import LeadForm from '../directory/LeadForm.vue'
import { salaryParts } from '../finance/payrollLabels.js'
import EmployeeForm from '../directory/EmployeeForm.vue'
import AccountPanel from './AccountPanel.vue'
import SearchPanel from './SearchPanel.vue'

import PhoneDialog from '../account/PhoneDialog.vue'
import BookingPolicyForm from '../account/BookingPolicyForm.vue'
import SkillLevels from '../account/SkillLevels.vue'
import SubjectSettings from '../account/SubjectSettings.vue'

const state = useWorkspace()
const PayrollPage = defineAsyncComponent(() => import('../finance/PayrollPage.vue'))
const SalaryPaymentForm = defineAsyncComponent(() => import('../finance/SalaryPaymentForm.vue'))
const dialog = useTemplateRef('dialog')
const dialogContent = useTemplateRef('dialogContent')
const { type, data } = state.modal
const dialogs = {
  booking: [data.id ? 'Запись' : 'Новая запись', BookingForm],
  leave: ['Отпуска сотрудника · ' + data.employee?.name, LeaveDialog],
  series: ['Занятия серии', SeriesDialog],
  reviews: ['Отзывы о занятиях', LessonReviews],
  task: [data.id ? 'Задача' : 'Новая задача', TaskForm],
  capacity: ['Лимиты занятий', CapacityForm],
  bookingPolicy: ['Правила самостоятельной записи', BookingPolicyForm],
  skillLevels: ['Уровни подготовки', SkillLevels],
  subjects: ['Направления занятий', SubjectSettings],
  employeePayroll: ['Зарплата · ' + data.name, PayrollPage],
  salaryPayment: [data.item && `${data.item.name} · ${salaryParts[data.item.part]}`, SalaryPaymentForm],
  client: ['Новый ученик', ClientForm],
  lead: ['Новый лид', LeadForm],
  clientGroups: ['Группы учеников', ClientGroups],
  editClient: ['Данные ученика', ClientForm],
  topUp: ['Пополнить баланс · ' + data.client?.name, ClientTopUp],
  editEmployee: ['Данные сотрудника', EmployeeForm],
  clientInfo: [data.name, SearchPanel],
  verifyPhone: [data.provider ? 'Привязать мессенджер' : 'Телефон', PhoneDialog],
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
    <header v-if="type !== 'booking'" :class="{ 'client-header': type === 'clientInfo' }">
      <div class="dialog-identity">
        <div class="dialog-heading">
          <h2 id="modal-heading">{{ title }}</h2>
          <button
            v-if="type === 'clientGroups' && state.can('clients.write')"
            type="button"
            class="secondary add-group"
            :disabled="!dialogContent || dialogContent.addDisabled"
            @click="dialogContent.addGroup()"
          >
            + группа
          </button>
          <ActionIcon
            v-if="type === 'employee' && data.editable"
            label="Изменить данные сотрудника"
            @click="state.open('editEmployee', data)"
          />
          <ActionIcon
            v-if="type === 'clientInfo' && state.can('clients.write')"
            label="Изменить ученика"
            @click="state.open('editClient', data)"
          />
        </div>
        <small v-if="type === 'task' && data.source" class="dialog-contact">Создано автоматически</small>
        <template v-if="type === 'clientInfo'">
          <a v-if="data.phone" :href="'tel:' + data.phone" class="dialog-contact dialog-phone">
            {{ data.phone }}
          </a>
          <p v-if="state.can('team.manage') && data.comment" class="dialog-contact dialog-comment">
            {{ data.comment }}
          </p>
        </template>
      </div>
      <button aria-label="Закрыть" class="icon" @click="state.close()"><X /></button>
    </header>
    <component
      :is="component"
      ref="dialogContent"
      v-bind="type === 'employeePayroll' ? { employeeCard: data } : {}"
    />
  </dialog>
</template>

<style lang="stylus" scoped>
.dialog > .client-header
  align-items start

.dialog-identity
  display grid
  justify-items start
  min-width 0

.dialog-contact
  color var(--muted)
  font-size 13px

.dialog-phone
  font-variant-numeric tabular-nums

  &:hover, &:focus-visible
    color var(--text)

.dialog-comment
  margin 3px 0 0
  white-space pre-wrap
  overflow-wrap anywhere

.dialog-heading
  display flex
  align-items center
  gap 8px
  min-width 0

  h2
    overflow-wrap anywhere

  button
    flex none

  .add-group
    min-height 28px
    padding 3px 8px
    font-size 12px
</style>
