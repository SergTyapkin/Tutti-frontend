<script setup>
import { onMounted, onUnmounted, watch } from 'vue'
import { ListChecks } from '@lucide/vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiContractError, errorText } from './shared/api.js'
import { dayInZone } from './shared/time.js'
import { provideWorkspace } from './workspace.js'
import LoginPage from './shell/LoginPage.vue'
import AppHeader from './shell/AppHeader.vue'
import SideNav from './shell/SideNav.vue'
import TaskList from './tasks/TaskList.vue'
import AppDialogs from './shell/AppDialogs.vue'
import ClientShell from './client/ClientShell.vue'
import './styles/shell.styl'
import './styles/controls.styl'

const route = useRoute()
const router = useRouter()
const state = provideWorkspace()

watch(() => state.session?.theme, theme => {
  document.documentElement.dataset.theme = theme || 'system'
}, { immediate: true, flush: 'sync' })

watch(() => route.name, name => {
  const kind = state.session?.kind
  if (!kind || name === 'invite') return
  if (kind === 'staff' && route.meta.client) void router.replace('/')
  if (kind === 'client' && !route.meta.client) void router.replace('/cabinet')
})

async function restore() {
  state.pending = true
  try {
    await router.isReady()
    if (route.name === 'invite') {
      await state.request('/health')
      state.pending = false
    } else {
      await state.enter(await state.request('/session'), { restored: true })
    }
  } catch (error) {
    if (error.status !== 401 && !(error instanceof ApiContractError)) state.error = errorText(error)
    state.pending = false
  }
}

function reload() {
  window.location.reload()
}

function clearSelection(event) {
  if (!event.target.closest('.task-marker, .task-row')) state.clearTaskFocus()
}

function handleShortcut(event) {
  if (event.key === 'Escape') state.clearTaskFocus()
  if (state.session?.kind === 'staff' && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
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
  <main v-if="state.contractError" class="loader">
    <div class="form">
      <p class="alert" role="alert">{{ state.contractError }}</p>
      <button class="secondary" @click="reload">Обновить страницу</button>
    </div>
  </main>
  <RouterView v-else-if="route.name === 'invite' && !state.pending" />
  <ClientShell v-else-if="state.session?.kind === 'client'" :key="state.session.client_id" />
  <div
    v-else-if="state.session && !route.meta.client"
    :key="state.session.employee.id"
    class="workspace"
    @pointerdown="clearSelection"
  >
    <SideNav />
    <AppHeader />

    <main class="content" :aria-busy="state.pending">
      <div v-if="state.taskError && !state.tasksOpen" class="alert task-error-mobile" role="alert">{{ state.taskError }}</div>
      <div v-if="state.error" class="alert" role="alert">
        {{ state.error }}
        <button class="link" @click="state.load()">Обновить</button>
      </div>
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.meta.page || route.name" />
        </Transition>
      </RouterView>
    </main>

    <button
      class="icon tasks-toggle"
      aria-label="Панель задач"
      :aria-expanded="state.tasksOpen"
      @click="state.tasksOpen = !state.tasksOpen"
    >
      <ListChecks />
    </button>
    <aside class="tasks-rail" :class="{ 'is-open': state.tasksOpen }" aria-label="Задачи">
      <TaskList />
    </aside>
    <Transition name="modal">
      <AppDialogs v-if="state.modal" :key="state.modal.key" />
    </Transition>
  </div>

  <div v-else-if="state.pending || state.session" class="loader" role="status">Загрузка Tutti…</div>
  <LoginPage v-else />
</template>
