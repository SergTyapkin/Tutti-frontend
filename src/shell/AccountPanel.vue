<script setup>
import { ref } from 'vue'
import { CalendarOff, UserRound, Pencil, LogOut } from '@lucide/vue'
import { api } from '../shared/api.js'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import PersonAvatar from '../shared/PersonAvatar.vue'

const state = useWorkspace()
const { submit, error, busy } = useSubmission()
const { type, data } = state.modal
const password = ref('')

function switchEmployee() {
  submit(async () => {
    const session = await api('/session/switch', {
      method: 'POST',
      body: { employee_id: data.id, password: password.value },
    })
    await state.enter(session, { switched: true })
  })
}
</script>

<template>
  <form v-if="type === 'switch'" class="form" @submit.prevent="switchEmployee">
    <div class="person"><PersonAvatar :name="data.name" />{{ data.name }}</div>
    <label>Пароль сотрудника
      <input
        v-model="password"
        type="password"
        required
        autofocus
        autocomplete="current-password"
        maxlength="256"
      >
    </label>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy">Войти</button>
  </form>
  <div v-else-if="type === 'employee'" class="form">
    <p>{{ data.position }}</p>
    <p v-if="data.instruments.length">{{ data.instruments.join(' · ') }}</p>
    <p v-if="!data.active" class="muted">Ожидает активации</p>
    <button
      v-if="data.editable"
      class="icon"
      aria-label="Изменить данные сотрудника"
      title="Изменить данные сотрудника"
      @click="state.open('editEmployee', data)"
    >
      <Pencil />
    </button>
    <button v-if="data.active && data.editable" class="secondary" @click="state.open('leave', { employee: data })">
      <CalendarOff /> Отпуска сотрудника
    </button>
    <p v-if="data.manager_id" class="muted">Прямой руководитель · {{ state.employee(data.manager_id)?.name }}</p>
    <button v-if="data.active && data.bookable && state.can('calendar.write')" class="primary" @click="state.open('booking', { employee_id: data.id })">
      Записать ученика
    </button>
    <button v-if="data.active" class="secondary" @click="state.open('task', { assignee_id: data.id })">+ задача</button>
    <button v-if="data.active" class="secondary" @click="state.showEmployeeTasks(data.id)">Задачи сотрудника</button>
    <button v-if="state.can('payroll.manage')" class="secondary" @click="state.open('employeePayroll', data)">
      Настроить зарплату
    </button>
    <button v-if="data.active && data.id !== state.session.employee.id" class="link" @click="state.open('switch', data)">Сменить сотрудника</button>
  </div>
  <div v-else class="form">
    <button class="secondary" @click="state.navigate('/account')"><UserRound /> Открыть мой профиль</button>
    <div class="results">
      <button
        v-for="person in state.employees.filter(item => item.active)"
        :key="person.id"
        class="result"
        :disabled="person.id === state.session.employee.id"
        @click="state.open('switch', person)"
      >
        <PersonAvatar :name="person.name" />{{ person.name }}<small>{{ person.position }}</small>
      </button>
    </div>
    <button class="secondary" @click="state.logout()"><LogOut /> Выйти</button>
  </div>
</template>
