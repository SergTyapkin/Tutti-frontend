<script setup>
import { Pencil, Trash2 } from '@lucide/vue'

defineProps({
  label: { type: String, required: true },
  remove: Boolean,
})
</script>

<template>
  <button
    type="button"
    class="icon"
    :aria-label="label"
    :title="label"
  >
    <Trash2 v-if="remove" :size="17" />
    <Pencil v-else :size="17" />
  </button>
</template>
