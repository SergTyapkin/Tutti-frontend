<script setup>
import { CalendarDays, UsersRound, ContactRound, ListChecks, LogOut } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
</script>

<template>
  <nav class="sidebar" aria-label="Разделы">
    <RouterLink class="brand" to="/"><img src="/tutti.png" alt=""><span>Tutti</span></RouterLink>
    <RouterLink to="/" class="nav-link" title="Календарь"><CalendarDays /><span>Календарь</span></RouterLink>
    <RouterLink
      v-if="state.can('clients.read')"
      to="/clients"
      class="nav-link"
      title="Клиенты"
    >
      <ContactRound /><span>Клиенты</span>
    </RouterLink>
    <RouterLink to="/team" class="nav-link" title="Команда"><UsersRound /><span>Команда</span></RouterLink>
    <RouterLink to="/tasks" class="nav-link" title="Задачи"><ListChecks /><span>Задачи</span></RouterLink>
    <button class="nav-link exit" title="Выйти" @click="state.logout()"><LogOut /><span>Выйти</span></button>
  </nav>
</template>
