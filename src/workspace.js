import { inject, onUnmounted, provide, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { api, ApiContractError, errorText } from './shared/api.js'
import { dayInZone } from './shared/time.js'
import { useOverlayHistory } from './shared/overlayHistory.js'

const key = Symbol('workspace')

export function useWorkspace() {
  return inject(key)
}

export function provideWorkspace() {
  const router = useRouter()
  const sessions = new BroadcastChannel('tutti-session')
  let loading = null
  let modalKey = 0
  let sessionGeneration = 0

  sessions.onmessage = () => {
    reset()
    window.location.reload()
  }
  onUnmounted(() => sessions.close())

  const state = reactive({
    session: null,
    employees: [],
    subjects: {},
    clients: [],
    savedTasks: [],
    pendingTasks: new Map(),
    taskError: '',
    get tasks() {
      return state.savedTasks.map(task => state.pendingTasks.get(task.id) || task)
    },
    updateTask,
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
    tasksOpen: false,
    showEmployeeTasks(employeeId) {
      state.clearTaskFocus()
      state.taskFilter = employeeId
      state.tasksOpen = true
      state.close()
    },
    focusTask(task) {
      state.hoveredTask = task?.id || null
    },
    clearTaskFocus() {
      state.hoveredTask = null
      state.selectedTask = null
    },
    pending: true,
    error: '',
    contractError: '',
    can: permission => state.session?.permissions?.includes(permission),
    scope: permission => state.session?.scopes?.[permission],
    employee: id => state.employees.find(person => person.id === id),
    client: id => state.clients.find(person => person.id === id),
    open(type, data = {}) {
      state.modal = { type, data, key: ++modalKey }
      overlays.sync()
    },
    close() {
      state.modal = null
      overlays.sync()
    },
    load,
    request,
    enter,
    logout,
    navigate,
  })
  const overlays = useOverlayHistory(router, () => state.modal, () => { state.modal = null })

  function reset() {
    loading?.abort()
    state.session = null
    state.calendar = null
    state.clearTaskFocus()
    state.employeeDraft = null
    state.taskFilter = 'mine'
    state.tasksOpen = false
    state.employees = []
    state.subjects = {}
    state.clients = []
    sessionGeneration += 1
    state.savedTasks = []
    state.pendingTasks.clear()
    state.taskError = ''
    state.close()
    state.error = ''
    state.pending = false
  }

  async function request(path, options) {
    try {
      return await api(path, options)
    } catch (error) {
      if (!options?.signal?.aborted) {
        if (error instanceof ApiContractError) {
          reset()
          state.contractError = error.message
        } else if (error.status === 401) {
          reset()
        }
      }
      throw error
    }
  }

  async function enter(session, { switched = false, restored = false } = {}) {
    reset()
    state.contractError = ''
    if (!restored) sessions.postMessage('changed')
    state.session = session
    state.today = dayInZone(session.timezone)
    state.day = state.today
    if (session.kind === 'client') {
      if (!router.currentRoute.value.meta.client) await router.replace('/cabinet')
      return
    }
    if (switched || router.currentRoute.value.meta.client
      || (router.currentRoute.value.name === 'clients' && !state.can('clients.read'))) {
      await overlays.settle()
      await router.replace('/')
    }
    await load()
  }

  async function load(day = state.day) {
    if (state.session?.kind === 'client') return
    loading?.abort()
    loading = new AbortController()
    const { signal } = loading
    state.pending = true
    if (day !== state.day) state.clearTaskFocus()
    state.day = day
    state.error = ''
    if (state.calendar?.day !== day) state.calendar = null

    try {
      const [employees, clients, tasks, calendar, subjects] = await Promise.all([
        request('/employees', { signal }),
        state.can('clients.read') ? request('/clients', { signal }) : [],
        request('/tasks', { signal }),
        request('/calendar?day=' + day, { signal }),
        request('/subjects', { signal }),
      ])
      if (!signal.aborted) {
        const current = new Map(state.savedTasks.map(task => [task.id, task]))
        state.savedTasks = tasks.map(task => {
          const latest = current.get(task.id)
          return latest?.version > task.version ? latest : task
        })
        Object.assign(state, { employees, clients, calendar, subjects })
      }
    } catch (error) {
      if (!signal.aborted) state.error = errorText(error)
    } finally {
      if (!signal.aborted) state.pending = false
    }
  }

  async function updateTask(task, changes) {
    if (!task.editable || state.pendingTasks.has(task.id)) return
    const toggling = Object.hasOwn(changes, 'completed')
    if (!navigator.onLine) {
      state.taskError = toggling
        ? 'Нет подключения к интернету. Статус задачи не изменён.'
        : 'Нет подключения к интернету. Изменения задачи не сохранены.'
      return
    }

    state.taskError = ''
    const generation = sessionGeneration
    const draft = { ...task, ...changes }
    state.pendingTasks.set(task.id, toggling ? draft : task)
    if (toggling) state.clearTaskFocus()

    const { title, description, assignee_id, due_date, due_time, version, completed } = draft
    try {
      const saved = await request('/tasks/' + task.id, {
        method: 'PUT',
        signal: AbortSignal.timeout(12_000),
        body: { title, description, assignee_id, due_date, due_time, version, completed },
      })
      if (generation !== sessionGeneration) return
      const index = state.savedTasks.findIndex(item => item.id === task.id)
      if (index >= 0 && state.savedTasks[index].version <= saved.version) state.savedTasks[index] = saved
    } catch (reason) {
      if (generation !== sessionGeneration) return
      state.taskError = 'Не удалось сохранить задачу. ' + errorText(reason)
    } finally {
      if (generation === sessionGeneration) state.pendingTasks.delete(task.id)
    }
  }

  async function navigate(path, query = {}) {
    state.close()
    await overlays.settle()
    await router.push({ path, query })
  }

  async function logout() {
    const destination = state.session?.kind === 'client' ? '/cabinet' : '/'
    try {
      await request('/session', { method: 'DELETE' })
      reset()
      sessions.postMessage('changed')
      await overlays.settle()
      await router.replace(destination)
    } catch (error) {
      if (state.session) state.error = errorText(error)
    }
  }

  provide(key, state)
  return state
}
