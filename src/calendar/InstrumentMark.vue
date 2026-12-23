<script setup>
import { computed } from 'vue'
import { Drum, Guitar, MicVocal, Music2, Music4, Piano } from '@lucide/vue'
import { instrumentKey } from './instruments.js'

const props = defineProps({
  name: { type: String, required: true },
  iconOnly: Boolean,
})
const icons = new Map([
  ['ударные', Drum], ['гитара', Guitar], ['вокал', MicVocal],
  ['фортепиано', Piano], ['сольфеджио', Music4],
])
const icon = computed(() => icons.get(instrumentKey(props.name)) || (props.iconOnly ? Music2 : null))
</script>

<template>
  <span
    class="instrument-mark"
    :class="{ 'has-icon': !!icon }"
    :title="name"
    :aria-label="name"
  >
    <component
      :is="icon"
      v-if="icon"
      :size="14"
      aria-hidden="true"
    />
    <template v-else>{{ name }}</template>
  </span>
</template>
