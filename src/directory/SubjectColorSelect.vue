<script setup>
import { subjectColors, subjectSwatch } from '../calendar/subjectColors.js'

const color = defineModel({ type: String, required: true })
defineProps({ label: { type: String, required: true }, disabled: Boolean })
</script>

<template>
  <span class="subject-color-control">
    <span class="subject-swatch" :style="{ backgroundColor: subjectSwatch(color) }" aria-hidden="true" />
    <select v-model="color" :aria-label="label" :disabled="disabled">
      <option v-for="item in subjectColors" :key="item.value" :value="item.value">{{ item.label }}</option>
    </select>
  </span>
</template>

<style lang="stylus" scoped>
.subject-color-control
  display inline-flex
  align-items center
  gap 6px

.subject-swatch
  width 12px
  height 12px
  border-radius 50%
  flex none
</style>
