<script setup>
import { computed, ref, useId } from 'vue'
import { ChevronDown, Plus } from '@lucide/vue'
import InstrumentMark from '../calendar/InstrumentMark.vue'
import { instrumentKey, uniqueInstruments } from '../calendar/instruments.js'
import { subjectColor } from '../calendar/subjectColors.js'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import SubjectColorSelect from './SubjectColorSelect.vue'

const props = defineProps({ options: { type: Array, required: true } })
const selected = defineModel({ type: Array, required: true })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const id = useId()
const label = 'Инструменты и предметы преподавания'
const text = ref('')
const custom = ref([])
const color = ref('orange')
const canColor = computed(() => state.scope('team.manage') === 'organization')
const names = computed(() => uniqueInstruments([
  ...Object.values(state.subjects).map(item => item.name),
  ...props.options, ...selected.value, ...custom.value,
]))
const keys = computed(() => new Set(selected.value.map(instrumentKey)))

function toggle(name) {
  const key = instrumentKey(name)
  selected.value = keys.value.has(key)
    ? selected.value.filter(item => instrumentKey(item) !== key)
    : [...selected.value, name]
}

async function updateColor(name, color) {
  state.subjects = await state.request('/subjects', { method: 'PUT', body: { name, color } })
}

function add() {
  const entry = text.value.trim()
  if (!entry || entry.length > 120) return

  const existing = names.value.find(item => instrumentKey(item) === instrumentKey(entry))
  const name = existing ?? entry
  submit(async () => {
    if (!existing && canColor.value) await updateColor(name, color.value)
    selected.value = uniqueInstruments([...selected.value, name])
    custom.value = uniqueInstruments([...custom.value, name])
    text.value = ''
  })
}

function position(event) {
  if (event.newState !== 'open') return
  const panel = event.currentTarget
  const anchor = panel.previousElementSibling.getBoundingClientRect()
  const top = Math.min(anchor.bottom + 5, window.innerHeight - Math.min(290, anchor.width))
  panel.style.left = anchor.left + 'px'
  panel.style.top = top + 'px'
  panel.style.width = anchor.width + 'px'
  panel.style.maxHeight = window.innerHeight - top - 8 + 'px'
}
</script>

<template>
  <div class="field">
    {{ label }}
    <button
      class="choice-trigger"
      type="button"
      :aria-label="label"
      :popovertarget="id"
    >
      <span>{{ selected.join(', ') || 'Выбрать предметы' }}</span>
      <ChevronDown :size="16" />
    </button>
    <div
      :id="id"
      class="choice-options instruments-menu"
      popover="auto"
      @beforetoggle="position"
    >
      <div v-for="name in names" :key="instrumentKey(name)" class="subject-row">
        <label class="inline">
          <input type="checkbox" :checked="keys.has(instrumentKey(name))" @change="toggle(name)">
          <InstrumentMark :name="name" aria-hidden="true" />
          <span>{{ name }}</span>
        </label>
        <SubjectColorSelect
          v-if="canColor"
          :model-value="subjectColor(name, state.subjects)"
          :label="'Цвет · ' + name"
          :disabled="busy"
          @update:model-value="submit(() => updateColor(name, $event))"
        />
      </div>
      <div class="add-instrument">
        <input
          v-model="text"
          aria-label="Новый предмет"
          placeholder="Новый предмет"
          maxlength="120"
          @keydown.enter.prevent="add"
        >
        <SubjectColorSelect
          v-if="canColor"
          v-model="color"
          label="Цвет нового предмета"
          :disabled="busy"
        />
        <button
          type="button"
          aria-label="Добавить предмет"
          :disabled="busy || !text.trim()"
          @click="add"
        >
          <Plus :size="17" />
        </button>
      </div>
      <p v-if="error" class="alert" role="alert">{{ error }}</p>
    </div>
  </div>
</template>

<style lang="stylus" scoped>
.instruments-menu
  overflow auto

  label
    padding 7px 8px
    cursor pointer

    :deep(.instrument-mark:not(.has-icon))
      display none

.add-instrument
  display flex
  gap 5px
  margin 4px

  input
    min-width 0

  button
    width auto

.subject-row
  display flex
  align-items center
  justify-content space-between
  gap 5px
</style>
