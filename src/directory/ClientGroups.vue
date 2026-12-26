<script setup>
import { computed, onMounted, ref } from 'vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'
import ActionIcon from '../shared/ActionIcon.vue'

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
      <label>Найти ученика <input v-model="search" type="search"></label>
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
        <button class="primary" :disabled="busy || draft.clients.length < 2">{{ draft.id ? 'Сохранить' : '+ группа' }}</button>
      </div>
    </form>
    <template v-else>
      <button
        v-if="state.can('clients.write')"
        class="secondary"
        :disabled="busy"
        @click="edit(null)"
      >
        + группа
      </button>
      <p v-if="!busy && !groups.length" class="muted">Сохранённых групп пока нет.</p>
      <ul class="results">
        <li v-for="item in groups" :key="item.id" class="group-row">
          <ul class="form">
            <li v-for="id in item.clients" :key="id">{{ state.client(id)?.name || 'Ученик' }}</li>
          </ul>
          <div class="actions">
            <template v-if="deleting === item.id">
              <button class="secondary" @click="deleting = null">Отмена</button>
              <ActionIcon
                remove
                label="Подтвердить удаление группы"
                :disabled="busy"
                @click="remove(item)"
              />
            </template>
            <template v-else>
              <ActionIcon v-if="state.can('clients.write')" label="Изменить группу" @click="edit(item)" />
              <ActionIcon
                v-if="state.can('clients.write')"
                remove
                label="Удалить группу"
                @click="deleting = item.id"
              />
            </template>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<style lang="stylus" scoped>
.group-row
  display grid
  grid-template-columns minmax(0, 1fr) auto
  align-items start
  gap 12px
  padding-block 10px
  border-bottom 1px solid var(--line)

  ul
    list-style none
    padding 0
    margin 0
    gap 4px
</style>
