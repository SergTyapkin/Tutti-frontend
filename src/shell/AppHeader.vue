<script setup>
import { Search, ChevronDown } from '@lucide/vue'
import PersonAvatar from '../shared/PersonAvatar.vue'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
</script>

<template>
  <header class="topbar">
    <button class="search-bar" aria-label="Поиск" @click="state.open('search')">
      <Search /><span>Поиск по Tutti</span><kbd>Ctrl K</kbd>
    </button>

    <div class="quick-switch" aria-label="Сменить сотрудника">
      <template v-for="person in state.employees" :key="person.id">
        <button
          v-if="person.active && person.id !== state.session.employee.id"
          :title="person.name"
          :aria-label="'Войти как ' + person.name"
          @click="state.open('switch', person)"
        >
          <PersonAvatar :name="person.name" />
        </button>
      </template>
    </div>
    <button class="account" aria-label="Аккаунт и смена сотрудника" @click="state.open('account')">
      <PersonAvatar :name="state.session.employee.name" />
      <span>{{ state.session.employee.name }}<small>{{ state.session.employee.position }}</small></span>
      <ChevronDown :size="16" />
    </button>
  </header>
</template>
