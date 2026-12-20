<script setup>
import { computed, onMounted, onUnmounted, ref, useTemplateRef } from 'vue'

const props = defineProps({
  clients: { type: Array, required: true },
  title: { type: String, required: true },
  instrument: { type: String, default: '' },
})
const box = useTemplateRef('box')
const height = ref(0)
const width = ref(0)
const custom = computed(() => props.clients.length && props.title !== props.instrument ? props.title : '')
const compact = computed(() => props.clients.length * 17 + (custom.value ? 15 : 0) > height.value || width.value < 140)
const lines = computed(() => Math.max(0, Math.floor(height.value / (compact.value ? 14 : 17))))
const visible = computed(() => props.clients.length > lines.value ? Math.max(0, lines.value - 1) : props.clients.length)
const observer = new ResizeObserver(([entry]) => {
  height.value = entry.contentRect.height
  width.value = entry.contentRect.width
})
onMounted(() => observer.observe(box.value))
onUnmounted(() => observer.disconnect())
</script>

<template>
  <div ref="box" class="lesson-details" :class="{ compact }">
    <template v-if="clients.length">
      <strong v-for="name in clients.slice(0, visible)" :key="name">{{ name }}</strong>
      <span v-if="visible < clients.length && lines">+ ещё {{ clients.length - visible }}</span>
      <span v-else-if="custom && height >= clients.length * (compact ? 14 : 17) + 14">{{ custom }}</span>
    </template>
    <strong v-else>{{ title }}</strong>
  </div>
</template>
