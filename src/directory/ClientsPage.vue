<script setup>
import { computed, ref } from 'vue'
import { Plus, Search, CalendarPlus } from '@lucide/vue'
import { useRoute } from 'vue-router'
import { useWorkspace } from '../workspace.js'
import PersonAvatar from '../shared/PersonAvatar.vue'

const state = useWorkspace()
const route = useRoute()
const search = ref('')
const clients = computed(() => state.clients.filter(person =>
  [person.name, person.phone].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()),
))
</script>

<template>
  <section v-if="state.can('clients.read')" class="page">
    <header class="page-header">
      <h1>Клиенты</h1>
      <button v-if="state.can('clients.write')" class="primary" @click="state.open('client')"><Plus /> Клиент</button>
    </header>
    <label class="filter-field">
      <Search /><input
        v-model="search"
        type="search"
        aria-label="Фильтр клиентов"
        placeholder="Имя или телефон"
      >
    </label>
    <div
      v-for="person in clients"
      :key="person.id"
      class="directory-row"
      :class="{ highlighted: person.id === route.query.id }"
    >
      <button class="row-title person" @click="state.open('clientInfo', person)">
        <PersonAvatar :name="person.name" />
        <span>{{ person.name }}<small v-if="person.phone">{{ person.phone }}</small></span>
      </button>
      <button v-if="state.can('calendar.write')" class="secondary" @click="state.open('booking', { client_ids: [person.id] })">
        <CalendarPlus /> Записать
      </button>
    </div>
    <p v-if="!clients.length" class="empty">Клиентов не найдено</p>
  </section>
  <p v-else class="empty">У вас нет доступа к клиентам</p>
</template>
