<script setup>
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { Check, Link2, Pencil } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { shortTime } from '../shared/time.js'
import { openTaskTarget } from './openTaskTarget.js'

import DeadlinePicker from './DeadlinePicker.vue'

const props = defineProps({
  task: { type: Object, required: true },
  showAssignee: Boolean,
  dragging: Boolean,
})
const state = useWorkspace()
const row = useTemplateRef('row')
const editor = useTemplateRef('editor')
const descriptionEditor = useTemplateRef('descriptionEditor')
const editing = ref(false)
const draft = ref({})
const busy = computed(() => state.pendingTasks.has(props.task.id))
const linked = computed(() => state.focusedTask === props.task.id)

function openTitle() {
  const task = props.task
  if (task.source || !task.editable) return openTaskTarget(state, task)
  return edit('title')
}

watch(linked, async focused => {
  if (!focused) return
  await nextTick()
  if (!row.value?.matches(':hover')) row.value?.scrollIntoView({ block: 'nearest' })
}, { immediate: true })

async function edit(field) {
  if (!props.task.editable || props.task.source || busy.value) return
  const { title, description, version } = props.task
  draft.value = { title, description, version }
  editing.value = true
  await nextTick()
  const input = field === 'description' ? descriptionEditor.value : editor.value
  input?.focus()
  if (field === 'title') input?.select()
}

function saveEdit(deadline) {
  if (!editing.value) return
  editing.value = false
  const title = draft.value.title.trim() || props.task.title
  const description = draft.value.description.trim()
  if (deadline || title !== props.task.title || description !== props.task.description) {
    update({ title, description, version: draft.value.version, ...deadline })
  }
}

function leaveEditor(event) {
  if (!event.target.closest('textarea.task-edit, .deadline-picker')) return

  const { currentTarget, relatedTarget } = event
  if (currentTarget.contains(relatedTarget)) return
  if (!relatedTarget && currentTarget.querySelector('.deadline-panel:popover-open')) return

  saveEdit()
}

function saveDeadline(date, time) {
  const deadline = { due_date: date || null, due_time: date && time ? time : null }
  if (editing.value) saveEdit(deadline)
  else update(deadline)
}

function update(changes) {
  return state.updateTask(props.task, changes)
}
</script>

<template>
  <article
    ref="row"
    class="task-row"
    :data-task-id="task.id"
    :class="{ complete: task.completed, 'is-linked': linked, 'is-dragging': dragging }"
    :draggable="!editing"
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
          <div class="task-copy" @focusout="leaveEditor">
            <div class="task-heading">
              <textarea
                v-if="editing"
                ref="editor"
                v-model="draft.title"
                class="task-title task-edit"
                aria-label="Название задачи"
                rows="1"
                maxlength="120"
                @keydown.enter.prevent="saveEdit()"
                @keydown.esc.stop="editing = false"
              />
              <button
                v-else
                class="task-title"
                :class="{ 'task-target': task.source }"
                :disabled="busy"
                @click="openTitle"
              >
                <span>{{ task.title }}</span><Link2 v-if="task.source" :size="13" aria-hidden="true" />
              </button>
              <button
                v-if="task.editable"
                class="icon edit-task"
                :aria-label="'Изменить задачу ' + task.title"
                :disabled="busy || editing"
                @click="state.open('task', task)"
              >
                <Pencil :size="15" />
              </button>
            </div>
            <Transition name="fade" :css="!task.description">
              <textarea
                v-if="editing"
                ref="descriptionEditor"
                v-model="draft.description"
                class="task-description task-edit"
                aria-label="Описание задачи"
                placeholder="Добавить описание"
                rows="1"
                maxlength="4000"
                @keydown.ctrl.enter.prevent="saveEdit()"
                @keydown.meta.enter.prevent="saveEdit()"
                @keydown.esc.stop="editing = false"
              />
            </Transition>
            <template v-if="!editing && task.description">
              <button v-if="task.editable && !task.source" class="task-description" @click="edit('description')">
                {{ task.description }}
              </button>
              <p v-else class="task-description">{{ task.description }}</p>
            </template>
            <Transition name="fade">
              <DeadlinePicker
                v-if="task.due_date || editing"
                :date="task.due_date || ''"
                :time="shortTime(task.due_time)"
                :disabled="busy || !task.editable"
                @save="saveDeadline"
              />
            </Transition>
          </div>
          <small v-if="showAssignee">{{ state.employee(task.assignee_id)?.name }}</small>
        </div>
      </div>
    </div>
  </article>
</template>
