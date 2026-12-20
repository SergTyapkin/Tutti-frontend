<script setup>
import { computed } from 'vue'
import { Drum, Guitar, MicVocal, Music2, Piano } from '@lucide/vue'

const props = defineProps({
  name: { type: String, required: true },
  iconOnly: Boolean,
})
const icons = { ударные: Drum, гитара: Guitar, вокал: MicVocal, фортепиано: Piano }
const icon = computed(() => icons[props.name.trim().toLowerCase()] || (props.iconOnly ? Music2 : null))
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
