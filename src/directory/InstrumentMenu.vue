<script setup>
import { computed, ref, useId } from 'vue'
import { ChevronDown, Plus } from '@lucide/vue'
import InstrumentMark from '../calendar/InstrumentMark.vue'
import { instrumentKey, uniqueInstruments } from '../calendar/instruments.js'

const props = defineProps({ options: { type: Array, required: true } })
const selected = defineModel({ type: Array, required: true })
const id = useId()
const label = 'Инструменты и предметы преподавания'
const text = ref('')
const custom = ref([])
const names = computed(() => uniqueInstruments([...props.options, ...selected.value, ...custom.value]))
const keys = computed(() => new Set(selected.value.map(instrumentKey)))

function toggle(name) {
  const key = instrumentKey(name)
  selected.value = keys.value.has(key)
    ? selected.value.filter(item => instrumentKey(item) !== key)
    : [...selected.value, name]
}

function add() {
  const entry = text.value.trim()
  if (!entry || entry.length > 120) return

  const name = names.value.find(item => instrumentKey(item) === instrumentKey(entry)) ?? entry
  selected.value = uniqueInstruments([...selected.value, name])
  custom.value = uniqueInstruments([...custom.value, name])
  text.value = ''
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
      <label v-for="name in names" :key="instrumentKey(name)" class="inline">
        <input type="checkbox" :checked="keys.has(instrumentKey(name))" @change="toggle(name)">
        <InstrumentMark :name="name" aria-hidden="true" />
        <span>{{ name }}</span>
      </label>
      <div class="add-instrument">
        <input
          v-model="text"
          aria-label="Новый предмет"
          placeholder="Новый предмет"
          maxlength="120"
          @keydown.enter.prevent="add"
        >
        <button
          type="button"
          aria-label="Добавить предмет"
          :disabled="!text.trim()"
          @click="add"
        >
          <Plus :size="17" />
        </button>
      </div>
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
</style>
