<script setup>
import { computed } from 'vue'
import { Drum, Guitar, MicVocal, Piano } from '@lucide/vue'

const props = defineProps({ name: { type: String, required: true } })
const icons = { ударные: Drum, гитара: Guitar, вокал: MicVocal, фортепиано: Piano }
const icon = computed(() => icons[props.name.trim().toLowerCase()])
</script>

<template>
  <span class="instrument-mark" :title="name" :aria-label="name">
    <component
      :is="icon"
      v-if="icon"
      :size="14"
      aria-hidden="true"
    />
    <template v-else>{{ name }}</template>
  </span>
</template>
