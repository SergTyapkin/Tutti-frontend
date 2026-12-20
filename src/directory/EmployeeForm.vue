<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import ShareLink from '../shared/ShareLink.vue'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const original = state.modal.data
const positions = ref([])
const ready = ref(false)
const invitation = ref('')
const bookable = ref(false)
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const schedule = reactive({ weekdays: [0, 1, 2, 3, 4], opens: '09:00', closes: '18:00' })
const instruments = ref('')
const form = reactive({
  name: '',
  position_id: '',
  manager_id: state.session.employee.id,
})
const managers = computed(() => state.employees.filter(person => person.id !== original.id).map(person => ({
  value: person.id,
  label: [person.name, person.position].filter(Boolean).join(' · '),
})))
const options = computed(() => positions.value.map(item => ({
  value: item.id,
  label: item.name,
  disabled: !item.permissions.every(permission => state.can(permission)),
})))

onMounted(() => submit(async () => {
  positions.value = await state.request('/positions')
  if (original.id || original.restored) {
    const data = original.restored ? original : await state.request('/employees/' + original.id)
    form.name = data.name
    form.position_id = data.position_id
    form.manager_id = data.manager_id
    form.version = data.version
    instruments.value = data.instruments.join(', ')
    bookable.value = !!data.schedule
    if (bookable.value) Object.assign(schedule, data.schedule)
  }
  ready.value = true
}))

function values() {
  const subjects = instruments.value.split(',').map(item => item.trim()).filter(Boolean)
  return { ...form, instruments: subjects, schedule: bookable.value ? { ...schedule } : null }
}

function createPosition() {
  state.employeeDraft = { ...original, ...values() }
  state.navigate('/positions', { create: '1' })
}

function reissue() {
  submit(async () => {
    const response = await state.request('/employees/' + original.id + '/invite', { method: 'POST' })
    invitation.value = response.invitation
  })
}

function save() {
  submit(async () => {
    const result = await state.request(original.id ? '/employees/' + original.id : '/employees', {
      method: original.id ? 'PUT' : 'POST',
      body: values(),
    })
    if (original.id) {
      if (original.id === state.session.employee.id) state.session = await state.request('/session')
      state.close()
    } else {
      invitation.value = result.invitation
    }
    await state.load()
  })
}
</script>

<template>
  <section v-if="invitation" class="form">
    <h3>Приглашение для {{ form.name }}</h3>
    <p class="muted">Передайте ссылку только сотруднику. Она действует до установки пароля или выпуска новой ссылки.</p>
    <ShareLink :url="invitation" />
    <button class="primary" @click="state.close()">Готово</button>
  </section>
  <form v-else-if="ready" class="form" @submit.prevent="save">
    <label>Имя и фамилия<input
      v-model.trim="form.name"
      autofocus
      required
      maxlength="120"
    ></label>
    <div class="field">
      Должность
      <ChoiceMenu
        v-model="form.position_id"
        label="Должность"
        :options="options"
        :action="state.can('positions.manage') ? 'Создать должность' : ''"
        @action="createPosition"
      />
    </div>
    <div v-if="form.manager_id !== null" class="field">
      Прямой руководитель
      <ChoiceMenu v-model="form.manager_id" label="Прямой руководитель" :options="managers" />
    </div>
    <label class="inline"><input v-model="bookable" type="checkbox"> Ведёт приём</label>
    <Transition name="fade">
      <div v-if="bookable" class="form">
        <label>Инструменты и типы занятий
          <input v-model="instruments" required placeholder="Гитара, вокал, сольфеджио">
        </label>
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
      </div>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <button class="primary" :disabled="busy || !form.position_id || (bookable && !schedule.weekdays.length)">
      {{ original.id ? 'Сохранить' : 'Создать приглашение' }}
    </button>
    <button
      v-if="original.id && !original.active"
      type="button"
      class="link"
      :disabled="busy"
      @click="reissue"
    >
      Заменить прежнюю ссылку приглашения
    </button>
  </form>
  <p v-else class="muted">{{ error || 'Загрузка…' }}</p>
</template>
