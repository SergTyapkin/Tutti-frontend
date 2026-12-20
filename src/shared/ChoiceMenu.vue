<script setup>
import { computed, nextTick, onBeforeUnmount, ref, useId, useTemplateRef } from 'vue'
import { Check, ChevronDown } from '@lucide/vue'

const model = defineModel({ type: [String, Number], default: '' })
const props = defineProps({
  options: { type: Array, required: true },
  label: { type: String, required: true },
  placeholder: { type: String, default: 'Выбрать' },
  action: { type: String, default: '' },
  compact: Boolean,
  disabled: Boolean,
})
const emit = defineEmits(['action'])
const trigger = useTemplateRef('trigger')
const menu = useTemplateRef('menu')
const menuId = useId()
const expanded = ref(false)
const selected = computed(() => props.options.find(option => option.value === model.value))

function position() {
  const box = trigger.value.getBoundingClientRect()
  const spaceBelow = window.innerHeight - box.bottom - 16
  const spaceAbove = box.top - 16
  const above = spaceBelow < 180 && spaceAbove > spaceBelow
  const width = Math.min(window.innerWidth - 24, Math.max(box.width, props.compact ? 205 : 240))
  Object.assign(menu.value.style, {
    width: width + 'px',
    left: Math.max(12, Math.min(box.left, window.innerWidth - width - 12)) + 'px',
    top: above ? 'auto' : box.bottom + 5 + 'px',
    bottom: above ? window.innerHeight - box.top + 5 + 'px' : 'auto',
    maxHeight: Math.min(290, above ? spaceAbove : spaceBelow) + 'px',
  })
}

function dismiss() {
  menu.value?.hidePopover()
  trigger.value?.focus({ preventScroll: true })
}

function onScroll(event) {
  if (!menu.value?.contains(event.target)) position()
}

function cleanup() {
  document.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', position)
}

async function toggle(event) {
  expanded.value = event.newState === 'open'
  if (!expanded.value) {
    cleanup()
    return
  }
  position()
  document.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', position)
  await nextTick()
  const selectedOption = menu.value?.querySelector('[aria-selected="true"]')
  const firstOption = menu.value?.querySelector('button:not(:disabled)')
  const target = selectedOption || firstOption
  target?.focus({ preventScroll: true })
  selectedOption?.scrollIntoView({ block: 'nearest' })
}

function choose(item) {
  model.value = item.value
  dismiss()
}

function chooseAction() {
  dismiss()
  emit('action')
}

function onKey(event) {
  const keys = ['ArrowUp', 'ArrowDown', 'Home', 'End']
  if (event.key === 'Tab') {
    menu.value.hidePopover()
    return
  }
  if (!keys.includes(event.key)) return
  event.preventDefault()
  const items = Array.from(menu.value.querySelectorAll('button:not(:disabled)'))
  let index = items.indexOf(document.activeElement)
  if (event.key === 'Home') index = 0
  if (event.key === 'End') index = items.length - 1
  if (event.key === 'ArrowUp') index -= 1
  if (event.key === 'ArrowDown') index += 1
  items[(index + items.length) % items.length]?.focus()
}

onBeforeUnmount(cleanup)
</script>

<template>
  <span class="choice" :class="{ compact }">
    <button
      ref="trigger"
      class="choice-trigger"
      type="button"
      :disabled="disabled"
      :aria-label="label"
      aria-haspopup="listbox"
      :aria-expanded="expanded"
      :popovertarget="menuId"
      @keydown.down.prevent="menu.showPopover()"
    >
      <span>{{ selected?.label || placeholder }}</span>
      <ChevronDown :size="16" />
    </button>
    <span
      :id="menuId"
      ref="menu"
      class="choice-options"
      role="listbox"
      :aria-label="label"
      popover="auto"
      @beforetoggle="toggle"
      @keydown="onKey"
    >
      <button
        v-for="item in options"
        :key="item.value"
        type="button"
        role="option"
        :aria-selected="model === item.value"
        :disabled="item.disabled"
        @click="choose(item)"
      >
        <span>{{ item.label }}</span>
        <Check v-if="model === item.value" :size="16" />
      </button>
      <button
        v-if="action"
        type="button"
        role="option"
        class="choice-action"
        @click="chooseAction"
      >
        + {{ action }}
      </button>
      <span v-if="!options.length && !action" class="muted">Нет вариантов</span>
    </span>
  </span>
</template>
