<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'
import { groupLabel } from './clientGroups.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const groups = ref([])
const draft = ref(null)
const deleting = ref(null)
const search = ref('')
const clients = computed(() => state.clients.filter(person =>
  person.name.toLowerCase().includes(search.value.trim().toLowerCase()),
))

async function load() {
  groups.value = await state.request('/client-groups')
}

onMounted(() => submit(load))

function edit(item) {
  draft.value = item ? { ...item, clients: [...item.clients] } : { clients: [] }
  search.value = ''
  deleting.value = null
}

function save() {
  submit(async () => {
    const { id, clients, version } = draft.value
    await state.request(id ? '/client-groups/' + id : '/client-groups', {
      method: id ? 'PUT' : 'POST',
      body: id ? { clients, version } : { clients },
    })
    draft.value = null
    await load()
  })
}

function remove(item) {
  submit(async () => {
    await state.request('/client-groups/' + item.id + '?version=' + item.version, { method: 'DELETE' })
    deleting.value = null
    await load()
  })
}
</script>

<template>
  <div class="form">
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <form v-if="draft" class="form" @submit.prevent="save">
      <label>Найти клиента <input v-model="search" type="search"></label>
      <fieldset class="participant-list">
        <legend>Участники · {{ draft.clients.length }}</legend>
        <label v-for="person in clients" :key="person.id" class="inline">
          <input v-model="draft.clients" type="checkbox" :value="person.id">
          {{ person.name }}
        </label>
      </fieldset>
      <div class="actions">
        <button
          type="button"
          class="secondary"
          :disabled="busy"
          @click="draft = null"
        >
          Отмена
        </button>
        <button class="primary" :disabled="busy || draft.clients.length < 2">Сохранить группу</button>
      </div>
    </form>
    <template v-else>
      <button
        v-if="state.can('clients.write')"
        class="secondary"
        :disabled="busy"
        @click="edit(null)"
      >
        Новая группа
      </button>
      <p v-if="!busy && !groups.length" class="muted">Сохранённых групп пока нет.</p>
      <ul class="results">
        <li v-for="item in groups" :key="item.id" class="form">
          <strong>{{ groupLabel(item, state.client) }}</strong>
          <div class="actions">
            <template v-if="deleting === item.id">
              <button class="secondary" @click="deleting = null">Отмена</button>
              <button class="danger" :disabled="busy" @click="remove(item)">Удалить группу</button>
            </template>
            <template v-else>
              <button v-if="state.can('calendar.write')" class="link" @click="state.open('booking', { client_ids: item.clients })">Записать</button>
              <button v-if="state.can('clients.write')" class="link" @click="edit(item)">Изменить</button>
              <button v-if="state.can('clients.write')" class="link" @click="deleting = item.id">Удалить</button>
            </template>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>
