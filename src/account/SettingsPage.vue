<script setup>
import { ChevronRight, ContactRound, ListFilter, UsersRound, Bot } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
</script>

<template>
  <section class="page">
    <header class="page-header"><h1>Настройки</h1></header>
    <div class="preferences">
      <button class="result" @click="state.navigate('/account')"><ContactRound /> Мой аккаунт <ChevronRight /></button>
      <button v-if="state.can('positions.manage')" class="result" @click="state.navigate('/settings/bots')"><Bot /> Боты Telegram и MAX <ChevronRight /></button>
      <template v-if="state.can('team.manage')">
        <button class="result" @click="state.navigate('/positions')"><UsersRound /> Должности и доступы <ChevronRight /></button>
        <button class="result" @click="state.open('capacity')"><ListFilter /> Лимиты занятий <ChevronRight /></button>
      </template>
    </div>
  </section>
</template>
