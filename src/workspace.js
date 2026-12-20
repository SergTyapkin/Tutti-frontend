import { inject, onUnmounted, provide, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { api, errorText } from './shared/api.js'
import { dayInZone } from './shared/time.js'

const key = Symbol('workspace')

export function useWorkspace() {
  return inject(key)
}

export function provideWorkspace() {
  const router = useRouter()
  const sessions = new BroadcastChannel('tutti-session')
  let loading = null
  let modalKey = 0

  sessions.onmessage = () => {
    reset()
    window.location.reload()
  }
  onUnmounted(() => sessions.close())

  const state = reactive({
    session: null,
    employees: [],
    clients: [],
    tasks: [],
    calendar: null,
    day: '',
    today: '',
    modal: null,
    employeeDraft: null,
    hoveredTask: null,
    selectedTask: null,
    get focusedTask() {
      return state.hoveredTask || state.selectedTask
    },
    taskFilter: 'mine',
    focusTask(task) {
      state.hoveredTask = task?.id || null
    },
    clearTaskFocus() {
      state.hoveredTask = null
      state.selectedTask = null
    },
    pending: true,
    error: '',
    can: permission => state.session?.permissions.includes(permission),
    employee: id => state.employees.find(person => person.id === id),
    client: id => state.clients.find(person => person.id === id),
    open(type, data = {}) {
      state.modal = { type, data, key: ++modalKey }
    },
    close() {
      state.modal = null
    },
    load,
    request,
    enter,
    logout,
    navigate,
  })

  function reset() {
    loading?.abort()
    state.session = null
    state.calendar = null
    state.clearTaskFocus()
    state.employeeDraft = null
    state.taskFilter = 'mine'
    state.employees = []
    state.clients = []
    state.tasks = []
    state.modal = null
    state.error = ''
    state.pending = false
  }

  async function request(path, options) {
    try {
      return await api(path, options)
    } catch (error) {
      if (error.status === 401 && !options?.signal?.aborted) {
        reset()
      }
      throw error
    }
  }

  async function enter(session, { switched = false, restored = false } = {}) {
    reset()
    if (!restored) sessions.postMessage('changed')
    state.session = session
    state.today = dayInZone(session.timezone)
    state.day = state.today
    if (switched || (router.currentRoute.value.name === 'clients' && !state.can('clients.read'))) {
      await router.replace('/')
    }
    await load()
  }

  async function load(day = state.day) {
    loading?.abort()
    loading = new AbortController()
    const { signal } = loading
    state.pending = true
    if (day !== state.day) state.clearTaskFocus()
    state.day = day
    state.error = ''
    if (state.calendar?.day !== day) state.calendar = null

    try {
      const [employees, clients, tasks, calendar] = await Promise.all([
        request('/employees', { signal }),
        state.can('clients.read') ? request('/clients', { signal }) : [],
        request('/tasks', { signal }),
        request('/calendar?day=' + day, { signal }),
      ])
      if (!signal.aborted) {
        Object.assign(state, { employees, clients, tasks, calendar })
      }
    } catch (error) {
      if (!signal.aborted) state.error = errorText(error)
    } finally {
      if (!signal.aborted) state.pending = false
    }
  }

  async function navigate(path, query = {}) {
    state.close()
    await router.push({ path, query })
  }

  async function logout() {
    try {
      await request('/session', { method: 'DELETE' })
      reset()
      sessions.postMessage('changed')
      await router.replace('/')
    } catch (error) {
      if (state.session) state.error = errorText(error)
    }
  }

  provide(key, state)
  return state
}
