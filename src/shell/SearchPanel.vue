<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronRight, CalendarDays } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { errorText } from '../shared/api.js'
import ClientBalance from '../directory/ClientBalance.vue'
import ClientSeriesPauses from '../directory/ClientSeriesPauses.vue'
import ClientInvitation from '../directory/ClientInvitation.vue'
import DisclosurePanel from '../shared/DisclosurePanel.vue'
import AppointmentResults from '../calendar/AppointmentResults.vue'

const state = useWorkspace()
const client = state.modal.type === 'clientInfo' ? state.modal.data : null
const canInvite = computed(() => client && !client.active && state.can('clients.write'))
const canReadBalance = computed(() => state.can('balances.read'))
const canManageCalendar = computed(() => state.can('calendar.write'))
const moreOpen = ref(Boolean(client?.invitation))
const text = ref('')
const error = ref('')
const bookings = ref([])
const pending = ref(false)

const results = computed(() => {
  const commands = [
    { name: 'Расписание', action: () => state.navigate('/') },
    { name: 'Мой аккаунт', action: () => state.navigate('/account') },
    { name: 'Настройки', action: () => state.navigate('/settings') },
    { name: 'Команда', action: () => state.navigate('/team') },
    { name: 'Добавить задачу', action: () => state.open('task') },
  ]
  if (state.can('clients.read')) commands.push({ name: 'Ученики', action: () => state.navigate('/clients') })
  if (state.can('clients.write')) commands.push({ name: 'Создать ученика', action: () => state.open('client') })
  if (state.can('calendar.write')) commands.push({ name: 'Новая запись', action: () => state.open('booking') })
  if (state.can('finance.manage')) commands.push({ name: 'Финансы', action: () => state.navigate('/finance') })
  if (state.can('payroll.manage')) commands.push({ name: 'Зарплаты', action: () => state.navigate('/payroll') })
  if (state.can('team.manage')) {
    commands.push(
      { name: 'Должности и доступы', action: () => state.navigate('/positions') },
      { name: 'Лимиты занятий', action: () => state.open('capacity') },
      { name: 'Добавить сотрудника', action: () => state.open('newEmployee') },
    )
  }

  const query = text.value.trim().toLowerCase()
  if (!query) return commands
  const entities = [
    ...state.employees.map(person => ({
      name: person.name, detail: person.position, action: () => state.open('employee', person),
    })),
    ...state.clients.map(person => ({
      name: person.name, detail: 'Ученик', keywords: [person.phone, person.keywords, person.comment].filter(Boolean).join(' '), action: () => state.open('clientInfo', person),
    })),
    ...state.tasks.map(task => ({
      name: task.title, detail: 'Задача', keywords: task.description, action: () => state.open('task', task),
    })),
  ]
  return [...commands, ...entities].filter(item =>
    [item.name, item.detail, item.keywords].join(' ').toLowerCase().includes(query),
  ).slice(0, 40)
})

watch(text, (value, _, onCleanup) => {
  error.value = ''
  bookings.value = []
  if (!state.can('clients.read') || (!client && !value.trim())) {
    pending.value = false
    return
  }
  const controller = new AbortController()
  pending.value = true
  const timer = setTimeout(async () => {
    try {
      const params = new URLSearchParams(client ? { client_id: client.id } : { q: value.trim() })
      bookings.value = await state.request('/appointments?' + params, { signal: controller.signal })
    } catch (reason) {
      if (!controller.signal.aborted) error.value = errorText(reason)
    } finally {
      if (!controller.signal.aborted) pending.value = false
    }
  }, client ? 0 : 200)

  onCleanup(() => {
    controller.abort()
    clearTimeout(timer)
  })
}, { immediate: true })

async function showBooking(result) {
  await state.navigate('/')
  await state.load(result.day)
  const booking = state.calendar?.appointments.find(item => item.id === result.id)
  if (booking && state.can('calendar.write')) state.open('booking', booking)
}
</script>

<template>
  <div class="form">
    <template v-if="client">
      <p v-if="state.can('team.manage') && client.comment" class="client-comment">{{ client.comment }}</p>
      <component :is="canReadBalance ? ClientBalance : 'section'" class="form" v-bind="canReadBalance ? { client } : {}">
        <section class="form">
          <h3>Занятия</h3>
          <button v-if="canManageCalendar" class="primary" @click="state.open('booking', { client_ids: [client.id] })">
            <CalendarDays /> Записать на занятие
          </button>
          <AppointmentResults
            :bookings="bookings"
            :error="error"
            :pending="pending"
            empty-text="У ученика пока нет записей"
            @open="showBooking"
          />
        </section>
        <template v-if="canReadBalance && (canInvite || canManageCalendar)" #additional>
          <ClientInvitation v-if="canInvite" :client="client" />
          <ClientSeriesPauses v-if="canManageCalendar" :client-id="client.id" />
        </template>
      </component>
      <DisclosurePanel v-if="!canReadBalance && (canInvite || canManageCalendar)" v-model="moreOpen" label="Дополнительно">
        <ClientInvitation v-if="canInvite" :client="client" />
        <ClientSeriesPauses v-if="canManageCalendar" :client-id="client.id" />
      </DisclosurePanel>
    </template>
    <template v-else>
      <input
        v-model="text"
        autofocus
        type="search"
        aria-label="Поиск по Tutti"
        placeholder="Ученик, педагог, задача или раздел"
        maxlength="120"
      >
      <div v-if="results.length" class="results">
        <button
          v-for="(item, index) in results"
          :key="index"
          class="result"
          @click="item.action"
        >
          {{ item.name }} <small>{{ item.detail }}</small><ChevronRight :size="16" />
        </button>
      </div>
      <AppointmentResults
        v-if="bookings.length || error || pending || !results.length"
        :bookings="bookings"
        :error="error"
        :pending="pending"
        :empty-text="results.length ? '' : 'Ничего не найдено'"
        @open="showBooking"
      />
    </template>
  </div>
</template>
