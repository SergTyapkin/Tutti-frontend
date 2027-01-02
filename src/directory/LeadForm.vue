<script setup>
import { reactive, ref } from 'vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
const modal = state.modal
const { sources, onSaved } = modal.data
const { submit, busy, error } = useSubmission()
const draft = reactive({ name: '', phone: '', channel: '', comment: '' })
const addingSource = ref(false)

function addSource() {
  draft.channel = ''
  addingSource.value = true
}

function save() {
  submit(async () => {
    const item = await state.request('/leads', {
      method: 'POST',
      body: { ...draft, phone: draft.phone || null },
    })
    if (state.modal?.key === modal.key) state.close()
    await onSaved(item)
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <label>Имя <input
      v-model.trim="draft.name"
      maxlength="120"
      required
      autofocus
    ></label>
    <label>Телефон <input v-model.trim="draft.phone" type="tel" maxlength="32"></label>
    <label>Комментарий <textarea v-model="draft.comment" maxlength="4000" rows="3" /></label>
    <div class="field">
      Откуда пришёл
      <ChoiceMenu
        v-model="draft.channel"
        label="Откуда пришёл"
        :options="sources"
        action="+ источник"
        @update:model-value="addingSource = false"
        @action="addSource"
      />
      <label v-if="addingSource">Название источника
        <input v-model.trim="draft.channel" maxlength="120" required>
      </label>
    </div>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div class="actions">
      <button
        type="button"
        class="secondary"
        :disabled="busy"
        @click="state.close()"
      >
        Отмена
      </button>
      <button class="primary" :disabled="busy || !draft.name || !draft.channel">+ лид</button>
    </div>
  </form>
</template>
