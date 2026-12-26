<script setup>
import { computed, ref } from 'vue'
import { Plus, Search, CalendarPlus } from '@lucide/vue'
import { useRoute } from 'vue-router'
import { useWorkspace } from '../workspace.js'
import { matchesClient } from './clientSearch.js'
import PersonAvatar from '../shared/PersonAvatar.vue'
import { formatMoney } from '../shared/money.js'

const state = useWorkspace()
const route = useRoute()
const search = ref('')
const enrollment = ref('all')
const order = ref({ field: 'name', direction: 1 })
const states = {
  booked: { text: 'Записан', rank: 0 },
  past: { text: 'Нет предстоящих записей', rank: 1 },
  unbooked: { text: 'Без записей', rank: 2 },
}
const sections = [
  { value: 'all', label: 'Все' },
  { value: 'active', label: 'Активные' },
  { value: 'needs_booking', label: 'Надо записать' },
  { value: 'inactive', label: 'Не ходят, баланс закончился' },
]
const collator = new Intl.Collator('ru', { sensitivity: 'base' })
const clients = computed(() => {
  const { field, direction } = order.value
  const query = search.value.trim()
  const matching = state.clients.filter(person =>
    (enrollment.value === 'all' || enrollment.value === person.enrollment_status)
    && matchesClient(person, query, states[person.booking_status].text),
  )
  return matching.sort((a, b) => {
    const names = collator.compare(a.name, b.name)
    if (field === 'name') return direction * names
    if (field === 'balance') {
      if (a.balance_amount == null || b.balance_amount == null) {
        return Number(a.balance_amount == null) - Number(b.balance_amount == null) || names
      }
      return direction * (a.balance_amount - b.balance_amount) || names
    }
    return direction * (states[a.booking_status].rank - states[b.booking_status].rank) || names
  })
})

function sortBy(field) {
  const direction = order.value.field === field ? -order.value.direction : 1
  order.value = { field, direction }
}

function sortState(field) {
  if (order.value.field !== field) return 'none'
  return order.value.direction === 1 ? 'ascending' : 'descending'
}
</script>

<template>
  <section v-if="state.can('clients.read')" class="page">
    <header class="page-header">
      <h1>Ученики</h1>
      <div class="actions">
        <button class="secondary" @click="state.open('clientGroups')">Группы</button>
        <button v-if="state.can('clients.write')" class="primary" @click="state.open('client')"><Plus /> ученик</button>
      </div>
    </header>
    <div class="tabs">
      <button
        v-for="section in sections"
        :key="section.value"
        :class="{ chosen: enrollment === section.value }"
        @click="enrollment = section.value"
      >
        {{ section.label }}
      </button>
    </div>
    <label class="filter-field">
      <Search /><input
        v-model="search"
        type="search"
        aria-label="Фильтр учеников"
        placeholder="Поиск по всем полям"
      >
    </label>
    <table class="clients-table">
      <thead>
        <tr>
          <th scope="col" :aria-sort="sortState('name')"><button @click="sortBy('name')">Имя <span aria-hidden="true">{{ sortState('name') === 'descending' ? '↓' : '↑' }}</span></button></th>
          <th scope="col" :aria-sort="sortState('booking_status')"><button @click="sortBy('booking_status')">Статус записи <span aria-hidden="true">{{ sortState('booking_status') === 'descending' ? '↓' : '↑' }}</span></button></th>
          <th v-if="state.can('balances.read')" scope="col" :aria-sort="sortState('balance')">
            <button type="button" title="Свободный остаток" @click="sortBy('balance')">
              Баланс <span aria-hidden="true">{{ sortState('balance') === 'descending' ? '↓' : '↑' }}</span>
            </button>
          </th>
          <th v-if="state.can('calendar.write')" scope="col"><span class="sr-only">Действия</span></th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="person in clients" :key="person.id" :class="{ highlighted: person.id === route.query.id }">
          <td>
            <button class="row-title person" @click="state.open('clientInfo', person)">
              <PersonAvatar :name="person.name" />
              <span>{{ person.name }}<small v-if="person.phone">{{ person.phone }}</small></span>
            </button>
          </td>
          <td><span class="client-status" :data-status="person.booking_status">{{ states[person.booking_status].text }}</span></td>
          <td v-if="state.can('balances.read')" class="student-balance">
            {{ person.balance_amount == null ? '—' : formatMoney(person.balance_amount) }}
          </td>
          <td v-if="state.can('calendar.write')">
            <button class="secondary" aria-label="Записать" @click="state.open('booking', { client_ids: [person.id] })">
              <CalendarPlus /> <span>Записать</span>
            </button>
          </td>
        </tr>
      </tbody>
    </table>
    <p v-if="!clients.length" class="empty">Учеников не найдено</p>
  </section>
  <p v-else class="empty">У вас нет доступа к ученикам</p>
</template>

<style lang="stylus" scoped>
.student-balance
  font-variant-numeric tabular-nums
  white-space nowrap
</style>
