<script setup>
import { computed, ref } from 'vue'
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
const completed = computed(() => filtered.value.filter(task => task.completed))
const active = computed(() => filtered.value.filter(task => !task.completed))

function prepareLeavingRow(row) {
  if (!completed.value.some(task => task.id === row.dataset.taskId)) return

  row.classList.add('complete')
  row.inert = true
}
</script>

<template>
  <section class="task-list">
    <header>
      <h2>Задачи</h2>
      <button class="icon add-task" aria-label="Добавить задачу" @click="state.open('task')"><Plus /></button>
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
        />
      </div>
    </Transition>
  </section>
</template>
