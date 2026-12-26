<script setup>
import { computed, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { uniqueInstruments } from '../calendar/instruments.js'
import { subjectColor } from '../calendar/subjectColors.js'
import SubjectColorSelect from '../directory/SubjectColorSelect.vue'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const name = ref('')
const color = ref('orange')
const subjects = computed(() => uniqueInstruments([
  ...Object.values(state.subjects).map(item => item.name),
  ...state.employees.flatMap(item => item.instruments),
]))

function save(name, color, adding = false) {
  submit(async () => {
    state.subjects = await state.request('/subjects', { method: 'PUT', body: { name, color } })
    if (adding) {
      reset()
    }
  })
}

function reset() {
  name.value = ''
  color.value = 'orange'
}
</script>

<template>
  <section class="form">
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <ul class="results">
      <li v-for="item in subjects" :key="item" class="result">
        <span>{{ item }}</span>
        <SubjectColorSelect
          :model-value="subjectColor(item, state.subjects)"
          :label="'Цвет · ' + item"
          :disabled="busy"
          @update:model-value="save(item, $event)"
        />
      </li>
    </ul>
    <form class="form" @submit.prevent="save(name, color, true)">
      <label>Новое направление <input v-model.trim="name" maxlength="120" required></label>
      <SubjectColorSelect v-model="color" label="Цвет нового направления" :disabled="busy" />
      <button class="primary" :disabled="busy || !name">Добавить направление</button>
    </form>
  </section>
</template>
