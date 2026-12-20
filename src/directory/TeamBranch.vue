<script setup>
import { computed } from 'vue'
import { useWorkspace } from '../workspace.js'
import PersonAvatar from '../shared/PersonAvatar.vue'

const props = defineProps({ managerId: { type: String, default: null } })
const state = useWorkspace()
const people = computed(() => state.employees.filter(person => person.manager_id === props.managerId))
</script>

<template>
  <ul v-if="people.length" class="team-branch">
    <li v-for="person in people" :key="person.id">
      <button class="directory-row" @click="state.open('employee', person)">
        <PersonAvatar :name="person.name" />
        <span class="row-title">{{ person.name }}<small>{{ person.position }}</small></span>
        <small v-if="!person.active">Приглашён</small>
        <small v-else-if="person.bookable">До {{ person.capacity ?? state.session.default_capacity }} чел.</small>
      </button>
      <TeamBranch :manager-id="person.id" />
    </li>
  </ul>
</template>
