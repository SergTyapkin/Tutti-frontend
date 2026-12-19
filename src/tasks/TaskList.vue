<script setup>
import { computed, ref } from 'vue'
import { Check, Plus, ChevronDown, Clock3 } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { changeDay, formatDay, shortTime } from '../shared/time.js'
import { errorText } from '../shared/api.js'
import './tasks.styl'

const props = defineProps({ full: Boolean })
const state = useWorkspace()
const filter = ref(props.full ? 'all' : 'mine')
const showDone = ref(false)
const updating = ref(new Set())
const filtered = computed(() => state.tasks.filter(item => {
  if (filter.value === 'all') return true
  return item.assignee_id === (filter.value === 'mine' ? state.session.employee.id : filter.value)
}))
const completed = computed(() => filtered.value.filter(task => task.completed))
const active = computed(() => filtered.value.filter(task => !task.completed))

function deadline(day) {
  if (!day) return 'Без срока'
  if (day === state.today) return 'Сегодня'
  if (day === changeDay(state.today, 1)) return 'Завтра'
  return formatDay(day, { day: 'numeric', month: 'short' })
}

async function toggle(task) {
  if (updating.value.has(task.id)) return
  const { title, description, assignee_id, due_date, due_time, version } = task
  updating.value.add(task.id)
  try {
    await state.request('/tasks/' + task.id, {
      method: 'PUT',
      body: { title, description, assignee_id, due_date, due_time, version, completed: !task.completed },
    })
    await state.load()
  } catch (error) {
    state.error = errorText(error)
  } finally {
    updating.value.delete(task.id)
  }
}
</script>

<template>
  <section class="task-list" :class="{ full }">
    <header>
      <h2>Задачи <span>{{ active.length }}</span></h2>
      <button class="icon add-task" aria-label="Добавить задачу" @click="state.open('task')"><Plus /></button>
    </header>

    <div class="task-filters">
      <button :class="{ chosen: filter === 'mine' }" @click="filter = 'mine'">Мои</button>
      <button :class="{ chosen: filter === 'all' }" @click="filter = 'all'">Все</button>
      <label class="filter-person" :class="{ chosen: !['all', 'mine'].includes(filter) }">
        {{ state.employee(filter)?.name.split(' ')[0] || 'Сотрудник' }} <ChevronDown :size="14" />
        <select v-model="filter" aria-label="Фильтр по сотруднику">
          <option value="all">Все сотрудники</option>
          <option value="mine">Мои задачи</option>
          <option v-for="employee in state.employees" :key="employee.id" :value="employee.id">{{ employee.name }}</option>
        </select>
      </label>
    </div>

    <p v-if="!active.length" class="empty">Нет открытых задач</p>
    <template v-for="group in [active, completed]" :key="group === active ? 'active' : 'done'">
      <button
        v-if="group === completed && group.length"
        class="done-toggle"
        :aria-expanded="showDone"
        @click="showDone = !showDone"
      >
        <ChevronDown :size="15" /> Выполнены · {{ group.length }}
      </button>
      <template v-if="group === active || showDone">
        <div
          v-for="task in group"
          :key="task.id"
          class="task-row"
          :class="{ complete: task.completed }"
        >
          <button
            class="check"
            :disabled="!task.editable || updating.has(task.id)"
            :aria-label="(task.completed ? 'Вернуть ' : 'Завершить ') + task.title"
            @click="toggle(task)"
          >
            <Check v-if="task.completed" :size="14" />
          </button>
          <button class="task-text" @click="state.open('task', task)">
            <strong>{{ task.title }}</strong>
            <span :class="{ overdue: task.due_date && task.due_date < state.today && !task.completed }">
              <Clock3 :size="13" /> {{ deadline(task.due_date) }} {{ shortTime(task.due_time) }}
              <template v-if="filter === 'all'"> · {{ state.employee(task.assignee_id)?.name }}</template>
            </span>
          </button>
        </div>
      </template>
    </template>
  </section>
</template>
