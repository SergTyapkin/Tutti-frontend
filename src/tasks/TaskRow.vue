<script setup>
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Check, Pencil } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { shortTime } from '../shared/time.js'
import { errorText } from '../shared/api.js'

import DeadlinePicker from './DeadlinePicker.vue'

const props = defineProps({
  task: { type: Object, required: true },
  showAssignee: Boolean,
})
const state = useWorkspace()
const row = useTemplateRef('row')
const editor = useTemplateRef('editor')
const editing = ref('')
const draft = ref({})
const busy = ref(false)
const completing = ref(false)
const linked = computed(() => state.focusedTask === props.task.id)

watch(linked, async focused => {
  if (!focused) return
  await nextTick()
  if (!row.value?.matches(':hover')) row.value?.scrollIntoView({ block: 'nearest' })
}, { immediate: true })

async function edit() {
  if (!props.task.editable || busy.value) return
  const { title, version } = props.task
  draft.value = { title, version }
  editing.value = 'title'
  await nextTick()
  editor.value?.select()
}

function saveTitle() {
  if (editing.value !== 'title') return
  const title = draft.value.title.trim()
  editing.value = ''
  if (title && title !== props.task.title) update({ title, version: draft.value.version })
}

function saveDeadline(date, time) {
  update({ due_date: date || null, due_time: date && time ? time : null })
}

async function update(changes) {
  if (busy.value || !props.task.editable) return
  const { id, title, description, assignee_id, due_date, due_time, version, completed } = props.task
  busy.value = true
  try {
    const saved = await state.request('/tasks/' + id, {
      method: 'PUT',
      body: { title, description, assignee_id, due_date, due_time, version, completed, ...changes },
    })

    if (changes.completed) {
      completing.value = true
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await new Promise(resolve => setTimeout(resolve, 460))
      }
      if (state.selectedTask === id) state.selectedTask = null
      if (state.hoveredTask === id) state.focusTask(null)
    }
    const index = state.tasks.findIndex(item => item.id === id)
    if (index >= 0 && state.tasks[index].version <= saved.version) state.tasks[index] = saved
    if ('due_date' in changes) await state.load()
  } catch (reason) {
    if (reason.status === 409) await state.load()
    state.error = errorText(reason)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <article
    ref="row"
    class="task-row"
    :class="{ complete: task.completed, completing, 'is-linked': linked }"
    @mouseenter="state.focusTask(task)"
    @mouseleave="state.focusTask(null)"
    @focusin="state.focusTask(task)"
    @focusout="!$event.currentTarget.contains($event.relatedTarget) && state.focusTask(null)"
  >
    <div class="task-clip">
      <div class="task-body">
        <button
          class="check"
          :aria-label="(task.completed ? 'Вернуть ' : 'Завершить ') + task.title"
          :disabled="!task.editable || busy"
          @click="update({ completed: !task.completed })"
        >
          <Check :size="15" />
        </button>
        <div class="task-text">
          <div class="task-heading">
            <input
              v-if="editing === 'title'"
              ref="editor"
              v-model="draft.title"
              aria-label="Название задачи"
              maxlength="120"
              @keydown.enter.prevent="saveTitle"
              @keydown.esc.prevent="editing = ''"
              @blur="saveTitle"
            >
            <button
              v-else
              class="task-title"
              :disabled="busy"
              @click="task.editable ? edit() : state.open('task', task)"
            >
              <span>{{ task.title }}</span>
            </button>
            <button
              v-if="task.editable"
              class="icon edit-task"
              :aria-label="'Изменить задачу ' + task.title"
              :disabled="busy"
              @click="state.open('task', task)"
            >
              <Pencil :size="15" />
            </button>
          </div>
          <p v-if="task.description" class="task-description">{{ task.description }}</p>
          <DeadlinePicker
            :date="task.due_date || ''"
            :time="shortTime(task.due_time)"
            label="Без срока"
            :disabled="busy || !task.editable"
            @save="saveDeadline"
          />
          <small v-if="showAssignee">{{ state.employee(task.assignee_id)?.name }}</small>
        </div>
      </div>
    </div>
  </article>
</template>
