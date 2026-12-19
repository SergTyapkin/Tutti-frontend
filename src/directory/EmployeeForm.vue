<script setup>
import { reactive, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const bookable = ref(false)
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const schedule = reactive({
  weekdays: [0, 1, 2, 3, 4],
  opens: '09:00',
  closes: '18:00',
})
const form = reactive({
  name: '',
  login: '',
  password: '',
  position: '',
  manager_id: state.session.employee.id,
  can_schedule: false,
})

function save() {
  submit(async () => {
    await state.request('/employees', {
      method: 'POST',
      body: { ...form, schedule: bookable.value ? schedule : null },
    })
    state.close()
    await state.load()
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <label>Имя и фамилия<input
      v-model.trim="form.name"
      autofocus
      required
      maxlength="120"
    ></label>
    <div class="fields">
      <label>Должность<input v-model.trim="form.position" required maxlength="120"></label>
      <label>Руководитель
        <select v-model="form.manager_id">
          <option v-for="person in state.employees" :key="person.id" :value="person.id">{{ person.name }}</option>
        </select>
      </label>
    </div>
    <label>Логин<input
      v-model.trim="form.login"
      required
      maxlength="120"
      autocomplete="off"
    ></label>
    <label>Пароль для входа
      <input
        v-model="form.password"
        type="password"
        minlength="12"
        maxlength="256"
        placeholder="От 12 символов"
        autocomplete="new-password"
        required
      >
    </label>
    <label class="inline"><input v-model="form.can_schedule" type="checkbox"> Видит клиентов и управляет записями</label>
    <label class="inline"><input v-model="bookable" type="checkbox"> Ведёт приём</label>
    <template v-if="bookable">
      <div class="weekdays">
        <label v-for="(label, number) in weekdays" :key="label">
          {{ label }}
          <input v-model="schedule.weekdays" type="checkbox" :value="number">
        </label>
      </div>
      <div class="fields">
        <label>Начало приёма<input v-model="schedule.opens" type="time" required></label>
        <label>Конец приёма<input v-model="schedule.closes" type="time" required></label>
      </div>
    </template>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy || (bookable && !schedule.weekdays.length)">Добавить сотрудника</button>
  </form>
</template>
