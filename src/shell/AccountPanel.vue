<script setup>
import { ref } from 'vue'
import { LogOut } from '@lucide/vue'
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
    <p v-if="data.manager_id" class="muted">Руководитель · {{ state.employee(data.manager_id)?.name }}</p>
    <button v-if="data.bookable && state.can('calendar.write')" class="primary" @click="state.open('booking', { employee_id: data.id })">
      Записать клиента
    </button>
    <button class="secondary" @click="state.open('task', { assignee_id: data.id })">Назначить задачу</button>
    <button v-if="data.id !== state.session.employee.id" class="link" @click="state.open('switch', data)">Сменить сотрудника</button>
  </div>
  <div v-else class="form">
    <p class="muted">{{ state.session.organization }} · {{ state.session.timezone }}</p>
    <div class="results">
      <button
        v-for="person in state.employees"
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
