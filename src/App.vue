<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { ListChecks } from '@lucide/vue'
import { useRoute } from 'vue-router'
import { api, errorText } from './shared/api.js'
import { dayInZone } from './shared/time.js'
import { provideWorkspace } from './workspace.js'
import LoginPage from './shell/LoginPage.vue'
import AppHeader from './shell/AppHeader.vue'
import SideNav from './shell/SideNav.vue'
import TaskList from './tasks/TaskList.vue'
import AppDialogs from './shell/AppDialogs.vue'
import './styles/shell.styl'
import './styles/controls.styl'

const route = useRoute()
const state = provideWorkspace()
const tasksOpen = ref(false)

watch(() => state.session?.theme, theme => {
  document.documentElement.dataset.theme = theme || 'system'
}, { immediate: true, flush: 'sync' })

async function restore() {
  state.pending = true
  try {
    await state.enter(await api('/session'), { restored: true })
  } catch (error) {
    if (error.status !== 401) state.error = errorText(error)
    state.pending = false
  }
}

function clearSelection(event) {
  if (!event.target.closest('.task-marker, .task-row')) state.clearTaskFocus()
}

function handleShortcut(event) {
  if (event.key === 'Escape') state.clearTaskFocus()
  if (state.session && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    if (!state.modal) state.open('search')
  }
}

const timer = setInterval(() => {
  if (state.session) state.today = dayInZone(state.session.timezone)
}, 60_000)

onMounted(() => {
  if (window.location.pathname !== '/invite') restore()
  window.addEventListener('keydown', handleShortcut)
})

onUnmounted(() => {
  clearInterval(timer)
  window.removeEventListener('keydown', handleShortcut)
})
</script>

<template>
  <RouterView v-if="route.name === 'invite'" />
  <div
    v-else-if="state.session"
    :key="state.session.employee.id"
    class="workspace"
    @pointerdown="clearSelection"
  >
    <SideNav />
    <AppHeader />

    <main class="content" :aria-busy="state.pending">
      <div v-if="state.taskError && !tasksOpen" class="alert task-error-mobile" role="alert">{{ state.taskError }}</div>
      <div v-if="state.error" class="alert" role="alert">
        {{ state.error }}
        <button class="link" @click="state.load()">Обновить</button>
      </div>
      <RouterView v-slot="{ Component }">
        <Transition name="page" mode="out-in">
          <component :is="Component" :key="route.name" />
        </Transition>
      </RouterView>
    </main>

    <button
      class="icon tasks-toggle"
      aria-label="Панель задач"
      :aria-expanded="tasksOpen"
      @click="tasksOpen = !tasksOpen"
    >
      <ListChecks />
    </button>
    <aside class="tasks-rail" :class="{ 'is-open': tasksOpen }" aria-label="Задачи">
      <TaskList />
    </aside>
    <Transition name="modal">
      <AppDialogs v-if="state.modal" :key="state.modal.key" />
    </Transition>
  </div>

  <div v-else-if="state.pending" class="loader" role="status">Загрузка Tutti…</div>
  <LoginPage v-else />
</template>
