<script setup>
import { onMounted, onUnmounted } from 'vue'
import { api, errorText } from './shared/api.js'
import { dayInZone } from './shared/time.js'
import { provideWorkspace } from './workspace.js'
import LoginPage from './shell/LoginPage.vue'
import AppHeader from './shell/AppHeader.vue'
import SideNav from './shell/SideNav.vue'
import TaskList from './tasks/TaskList.vue'
import AppDialogs from './shell/AppDialogs.vue'
import './styles/shell.styl'

const state = provideWorkspace()

async function restore() {
  state.pending = true
  try {
    await state.enter(await api('/session'), { restored: true })
  } catch (error) {
    if (error.status !== 401) state.error = errorText(error)
    state.pending = false
  }
}

function handleShortcut(event) {
  if (state.session && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (!state.modal) state.open('search')
  }
}

const timer = setInterval(() => {
  if (state.session) state.today = dayInZone(state.session.timezone)
}, 60_000)

onMounted(() => {
  restore()
  window.addEventListener('keydown', handleShortcut)
})

onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('keydown', handleShortcut)
})
</script>

<template>
  <div v-if="state.session" :key="state.session.employee.id" class="workspace">
    <SideNav />
    <AppHeader />

    <main class="content" :aria-busy="state.pending">
      <div v-if="state.error" class="alert" role="alert">
        {{ state.error }}
        <button class="link" @click="state.load()">Обновить</button>
      </div>
      <RouterView />
    </main>

    <aside class="tasks-rail" aria-label="Задачи">
      <TaskList />
    </aside>
    <AppDialogs v-if="state.modal" :key="state.modal.type" />
  </div>

  <div v-else-if="state.pending" class="loader" role="status">Загрузка Tutti…</div>
  <LoginPage v-else />
</template>
