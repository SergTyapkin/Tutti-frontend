<script setup>
import { computed } from 'vue'
import { ChevronRight, ContactRound, ListFilter, UsersRound, Bot } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const options = [
  { value: 'system', label: 'Как на устройстве' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
]
const theme = computed(() => state.session?.theme || 'system')

function chooseTheme(value) {
  const session = state.session
  const previous = session.theme
  if (value === previous) return

  submit(async () => {
    session.theme = value
    try {
      await state.request('/account/theme', { method: 'PUT', body: { theme: value } })
    } catch (reason) {
      session.theme = previous
      throw reason
    }
  })
}
</script>

<template>
  <section class="page">
    <header class="page-header"><h1>Настройки</h1></header>
    <div class="preferences">
      <div class="field theme-setting">
        Оформление
        <ChoiceMenu
          :model-value="theme"
          label="Тема оформления"
          :disabled="busy"
          :options="options"
          @update:model-value="chooseTheme"
        />
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
      </div>
      <button class="result" @click="state.navigate('/account')"><ContactRound /> Мой аккаунт <ChevronRight /></button>
      <button v-if="state.can('positions.manage')" class="result" @click="state.navigate('/settings/bots')"><Bot /> Боты Telegram и MAX <ChevronRight /></button>
      <template v-if="state.can('team.manage')">
        <button class="result" @click="state.navigate('/positions')"><UsersRound /> Должности и доступы <ChevronRight /></button>
        <button class="result" @click="state.open('capacity')"><ListFilter /> Лимиты занятий <ChevronRight /></button>
      </template>
    </div>
  </section>
</template>
