<script setup>
import { onMounted, ref } from 'vue'
import { ArrowRight, CalendarDays } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { balanceLabels, formatMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const dashboard = ref(null)
const statusNames = { attended: 'Пришёл', missed: 'Пропустил', excused: 'Отменено' }
const membershipStates = { active: 'Активен', frozen: 'Заморожен', expired: 'Истёк' }

onMounted(() => submit(async () => { dashboard.value = await state.request('/portal') }))

function day(value) {
  return new Date(value).toLocaleDateString('ru-RU', { dateStyle: 'medium', timeZone: state.session.timezone })
}

function time(value) {
  return new Date(value).toLocaleTimeString('ru-RU', { timeStyle: 'short', timeZone: state.session.timezone })
}

function moreEntries() {
  submit(async () => {
    const balance = dashboard.value.balance
    const result = await state.request('/portal/balance?offset=' + balance.entries.length)
    dashboard.value.balance = { ...result, entries: [...balance.entries, ...result.entries] }
  })
}

function moreLessons() {
  submit(async () => {
    const result = await state.request('/portal?offset=' + dashboard.value.history.length)
    dashboard.value.history.push(...result.history)
    dashboard.value.more = result.more
  })
}

function moreUpcoming() {
  submit(async () => {
    const result = await state.request('/portal?upcoming_offset=' + dashboard.value.upcoming.length)
    dashboard.value.upcoming.push(...result.upcoming)
    dashboard.value.more_upcoming = result.more_upcoming
  })
}
</script>

<template>
  <section class="client-dashboard form">
    <h1>{{ dashboard?.name || state.session.name }}</h1>
    <RouterLink class="primary booking-link" to="/cabinet/book">Записаться на занятие <ArrowRight :size="18" /></RouterLink>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div v-if="dashboard" class="client-summary">
      <section class="form client-card">
        <h2>Баланс</h2>
        <strong class="balance-amount">{{ formatMoney(dashboard.balance.amount) }}</strong>
        <p>Пропуски · {{ dashboard.balance.misses }}</p>
        <p v-if="dashboard.balance.price != null">Тариф · {{ formatMoney(dashboard.balance.price) }}</p>
        <details v-if="dashboard.balance.entries.length">
          <summary>История баланса</summary>
          <ul class="results">
            <li v-for="entry in dashboard.balance.entries" :key="entry.id" class="result">
              <span>{{ balanceLabels[entry.kind] }}{{ entry.membership ? ' · ' + entry.membership : '' }}<small>{{ day(entry.created_at) }}</small></span>
              <strong v-if="entry.amount">{{ formatMoney(entry.amount) }}</strong>
              <small v-if="entry.misses">Пропуски {{ entry.misses }}</small>
            </li>
          </ul>
          <button
            v-if="dashboard.balance.more"
            class="link"
            :disabled="busy"
            @click="moreEntries"
          >
            Показать ещё
          </button>
        </details>
      </section>
      <section class="form client-card">
        <h2>Ближайшие занятия</h2>
        <p v-if="!dashboard.upcoming.length" class="muted">У вас пока нет предстоящих занятий.</p>
        <ul v-else class="results">
          <li v-for="item in dashboard.upcoming" :key="item.id" class="result">
            <CalendarDays :size="18" />
            <span>{{ item.subject }}<small>{{ item.teacher }}</small></span>
            <small>{{ day(item.start) }} · {{ time(item.start) }}–{{ time(item.end) }}</small>
          </li>
        </ul>
        <button
          v-if="dashboard.more_upcoming"
          class="link"
          :disabled="busy"
          @click="moreUpcoming"
        >
          Показать ещё
        </button>
      </section>
      <section v-if="dashboard.memberships.length" class="form client-card">
        <h2>Абонементы</h2>
        <div v-for="item in dashboard.memberships" :key="item.id">
          <strong>{{ item.name }} · {{ membershipStates[item.status] }}</strong>
          <p>До {{ formatDay(item.expires_on, { dateStyle: 'medium' }) }}</p>
          <p>Остаток {{ formatMoney(item.amount) }} · пропуски {{ item.misses }}</p>
        </div>
      </section>
      <section class="form client-card">
        <h2>История занятий</h2>
        <p v-if="!dashboard.history.length" class="muted">История занятий пока пуста.</p>
        <ul v-else class="results">
          <li v-for="item in dashboard.history" :key="item.id" class="result">
            <span>{{ item.subject }}<small>{{ item.teacher }} · {{ day(item.start) }}</small></span>
            <small>{{ statusNames[item.status] || 'Ожидает отметки' }}</small>
          </li>
        </ul>
        <button
          v-if="dashboard.more"
          class="link"
          :disabled="busy"
          @click="moreLessons"
        >
          Показать ещё
        </button>
      </section>
    </div>
    <p v-else-if="busy" class="muted">Загрузка кабинета…</p>
  </section>
</template>

<style lang="stylus" scoped>
.client-dashboard
  padding-block 24px

.booking-link
  display inline-flex
  gap 8px
  align-items center
  justify-self start

.client-summary
  display grid
  grid-template-columns repeat(auto-fit, minmax(280px, 1fr))
  gap 14px
  align-items start

.client-card
  border 1px solid var(--line)
  border-radius 12px
  padding 15px
  gap 9px

.balance-amount
  font-size 24px

@media (max-width: 640px)
  .client-summary
    grid-template-columns minmax(0, 1fr)
</style>
