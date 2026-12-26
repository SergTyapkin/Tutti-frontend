<script setup>
import { computed, ref, watch } from 'vue'
import { Plus, ChevronDown } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import TaskRow from './TaskRow.vue'
import './tasks.styl'

const state = useWorkspace()
const filter = computed({
  get: () => state.taskFilter,
  set(value) {
    state.clearTaskFocus()
    state.taskFilter = value
  },
})
const showDone = ref(false)
const people = computed(() => state.employees
  .filter(person => person.active)
  .map(person => ({ value: person.id, label: [person.name, person.position].filter(Boolean).join(' · ') })),
)
const filtered = computed(() => state.tasks.filter(item => {
  if (filter.value === 'all' || item.id === state.focusedTask) return true
  const person = filter.value === 'mine' ? state.session.employee.id : filter.value
  return item.assignee_id === person
}))
const order = ref([])
const dragged = ref(null)
const dropTarget = ref(null)
const orderKey = computed(() => 'tutti-task-order:' + state.session?.employee.id)
const sorted = computed(() => {
  const positions = new Map(order.value.map((id, index) => [id, index]))
  const position = task => positions.get(task.id) ?? order.value.length
  return [...filtered.value].sort((a, b) => position(a) - position(b))
})
const completed = computed(() => sorted.value.filter(task => task.completed))
const active = computed(() => sorted.value.filter(task => !task.completed))

watch(orderKey, key => {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    order.value = Array.isArray(saved) ? saved : []
  } catch {
    order.value = []
  }
}, { immediate: true })

function startDrag(event, task) {
  dragged.value = task
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', task.id)
}

function dragOver(event, task) {
  if (!dragged.value || dragged.value.id === task.id || dragged.value.completed !== task.completed) {
    dropTarget.value = null
    return
  }
  event.preventDefault()
  event.dataTransfer.dropEffect = 'move'
  const box = event.currentTarget.getBoundingClientRect()
  dropTarget.value = { id: task.id, after: event.clientY > box.top + box.height / 2 }
}

function stopDrag() {
  dragged.value = null
  dropTarget.value = null
}

function drop(event, task) {
  if (dropTarget.value?.id !== task.id || !dragged.value) return
  event.preventDefault()
  const ids = state.tasks.map(item => item.id)
  const next = [...new Set([...order.value.filter(id => ids.includes(id)), ...ids])]
    .filter(id => id !== dragged.value.id)
  next.splice(next.indexOf(task.id) + Number(dropTarget.value.after), 0, dragged.value.id)
  order.value = next
  try {
    localStorage.setItem(orderKey.value, JSON.stringify(next))
  } catch {
    // Keep the new order for this session if storage is unavailable.
  }
  stopDrag()
}

function dragClasses(task) {
  return {
    'drop-before': dropTarget.value?.id === task.id && !dropTarget.value.after,
    'drop-after': dropTarget.value?.id === task.id && dropTarget.value.after,
  }
}

function prepareLeavingRow(row) {
  if (!completed.value.some(task => task.id === row.dataset.taskId)) return

  row.classList.add('complete')
  row.inert = true
}
</script>

<template>
  <section class="task-list" :class="{ 'is-reordering': !!dragged }">
    <header>
      <h2>Задачи</h2>
      <button
        type="button"
        class="icon add-task"
        aria-label="Добавить задачу"
        title="Добавить задачу"
        @click="state.open('task')"
      >
        <Plus :size="16" />
      </button>
    </header>
    <div class="task-filters">
      <button :class="{ chosen: filter === 'mine' }" @click="filter = 'mine'">Мои</button>
      <button :class="{ chosen: filter === 'all' }" @click="filter = 'all'">Все</button>
      <ChoiceMenu
        v-model="filter"
        class="filter-person"
        :class="{ chosen: !['all', 'mine'].includes(filter) }"
        compact
        label="Фильтр по сотруднику"
        placeholder="Сотрудник"
        :options="people"
      />
    </div>

    <p v-if="state.taskError" class="alert" role="alert">{{ state.taskError }}</p>
    <p v-if="!active.length" class="empty">Нет открытых задач</p>
    <TransitionGroup name="rows" @before-leave="prepareLeavingRow">
      <TaskRow
        v-for="task in active"
        :key="task.id"
        :task="task"
        :show-assignee="filter === 'all'"
        :dragging="dragged?.id === task.id"
        :class="dragClasses(task)"
        @dragstart="startDrag($event, task)"
        @dragover="dragOver($event, task)"
        @drop="drop($event, task)"
        @dragend="stopDrag"
      />
    </TransitionGroup>
    <button
      v-if="completed.length"
      class="done-toggle"
      :aria-expanded="showDone"
      @click="showDone = !showDone"
    >
      <ChevronDown :size="15" /> Выполненные
    </button>
    <Transition name="fade">
      <div v-if="showDone">
        <TaskRow
          v-for="task in completed"
          :key="task.id"
          :task="task"
          :show-assignee="filter === 'all'"
          :dragging="dragged?.id === task.id"
          :class="dragClasses(task)"
          @dragstart="startDrag($event, task)"
          @dragover="dragOver($event, task)"
          @drop="drop($event, task)"
          @dragend="stopDrag"
        />
      </div>
    </Transition>
  </section>
</template>
