<script setup>
import { CalendarDays, UsersRound, ContactRound, Settings, ChartNoAxesColumn, WalletCards, Phone } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
</script>

<template>
  <nav class="sidebar" aria-label="Разделы">
    <RouterLink class="brand" to="/"><img src="/tutti.svg" alt=""><span>Tutti</span></RouterLink>
    <RouterLink to="/" class="nav-link" title="Расписание"><CalendarDays /><span>Расписание</span></RouterLink>
    <RouterLink
      v-if="state.can('clients.read')"
      to="/clients"
      class="nav-link"
      title="Ученики"
    >
      <ContactRound /><span>Ученики</span>
    </RouterLink>
    <RouterLink
      v-if="state.scope('clients.read') === 'organization'"
      to="/leads"
      class="nav-link"
      title="Лиды"
    >
      <Phone /><span>Лиды</span>
    </RouterLink>
    <RouterLink to="/team" class="nav-link" title="Команда"><UsersRound /><span>Команда</span></RouterLink>
    <RouterLink
      v-if="state.can('finance.manage')"
      to="/finance"
      class="nav-link"
      title="Финансы"
    >
      <ChartNoAxesColumn /><span>Финансы</span>
    </RouterLink>
    <RouterLink
      v-if="state.can('payroll.manage')"
      to="/payroll"
      class="nav-link"
      title="Зарплаты"
    >
      <WalletCards /><span>Зарплаты</span>
    </RouterLink>
    <RouterLink to="/settings" class="nav-link settings-link" title="Настройки"><Settings /><span>Настройки</span></RouterLink>
  </nav>
</template>
