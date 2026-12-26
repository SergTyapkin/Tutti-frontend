<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { onMounted, ref } from 'vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'
import { newId } from '../shared/id.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const levels = ref(null)
onMounted(() => submit(async () => { levels.value = await state.request('/skill-levels') }))

function add() {
  levels.value[newId()] = ''
}

function save() {
  submit(async () => {
    await state.request('/skill-levels', { method: 'PUT', body: { levels: levels.value } })
    state.close()
  })
}
</script>

<template>
  <form v-if="levels" class="form" @submit.prevent="save">
    <div v-for="(_, id) in levels" :key="id" class="actions">
      <label>Название уровня
        <input v-model.trim="levels[id]" maxlength="120" required>
      </label>
      <ActionIcon remove label="Удалить уровень" @click="delete levels[id]" />
    </div>
    <button type="button" class="secondary" @click="add">+ уровень</button>
    <button class="primary" :disabled="busy">Сохранить</button>
  </form>
  <p v-if="error" class="alert" role="alert">{{ error }}</p>
</template>
