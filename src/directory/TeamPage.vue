<script setup>
import { Plus, SlidersHorizontal } from '@lucide/vue'
import TeamBranch from './TeamBranch.vue'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
</script>

<template>
  <section class="page">
    <header class="page-header">
      <h1>Команда</h1>
      <div v-if="state.can('team.manage')" class="actions">
        <button class="secondary" @click="state.navigate('/positions')">
          <SlidersHorizontal /> Должности и доступы
        </button>
        <button class="primary" @click="state.open('newEmployee')">
          <Plus /> Сотрудник
        </button>
      </div>
    </header>
    <TeamBranch />
  </section>
</template>
