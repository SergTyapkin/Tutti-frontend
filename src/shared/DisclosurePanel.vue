<script setup>
import { useId } from 'vue'
import { ChevronDown } from '@lucide/vue'

defineProps({
  label: { type: String, required: true },
  borderless: Boolean,
})
const open = defineModel({ type: Boolean, default: false })
const panelId = useId()
</script>

<template>
  <section class="disclosure" :class="{ 'with-divider': !borderless }">
    <button
      type="button"
      :aria-expanded="open"
      :aria-controls="panelId"
      @click="open = !open"
    >
      {{ label }} <ChevronDown :size="16" />
    </button>
    <Transition name="fade">
      <div v-if="open" :id="panelId" class="form disclosure-content">
        <slot />
      </div>
    </Transition>
  </section>
</template>

<style lang="stylus" scoped>
.disclosure
  &.with-divider
    border-top 1px solid var(--line)

  > button
    display flex
    width 100%
    align-items center
    justify-content space-between
    padding 9px 0
    color var(--muted)
    font-weight 650
    transition color .15s

    &:hover, &:focus-visible
      color var(--text)

    svg
      transition transform .15s

    &[aria-expanded='true'] svg
      transform rotate(180deg)

.disclosure-content
  padding-block 4px 8px
</style>
