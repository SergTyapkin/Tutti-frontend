<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
})

const initials = computed(() => props.name.split(/\s+/).slice(0, 2).map(word => word[0]).join(''))
const tone = computed(() => Array.from(props.name).reduce((sum, char) => sum + char.codePointAt(0), 0) % 6)
</script>

<template>
  <span class="avatar" :data-tone="tone" aria-hidden="true">{{ initials }}</span>
</template>
