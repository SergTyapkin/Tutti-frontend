<script setup>
import { useId } from 'vue'
import { Link2 } from '@lucide/vue'

defineProps({
  fields: {
    type: Array,
    required: true,
    validator: fields => fields.length === 2 || fields.length === 3,
  },
})

const id = useId()
</script>

<template>
  <div
    class="linked-fields"
    :class="{ 'three-fields': fields.length === 3 }"
    role="group"
    aria-label="Связанные поля"
  >
    <template v-for="({ name, label }, index) in fields" :key="name">
      <div v-if="index" class="field-link" aria-hidden="true">
        <svg class="link-outline" viewBox="0 0 24 24" fill="none">
          <path
            d="M0 0 H.5 V2 Q.5 5 3.5 5 H20.5 Q23.5 5 23.5 2 V0 H24
               V24 H23.5 V22 Q23.5 19 20.5 19 H3.5 Q.5 19 .5 22 V24 H0 Z"
            fill="var(--panel)"
          />
          <path
            d="M.5 0 V2 Q.5 5 3.5 5 H20.5 Q23.5 5 23.5 2 V0
               M.5 24 V22 Q.5 19 3.5 19 H20.5 Q23.5 19 23.5 22 V24"
            stroke="var(--field-edge)"
          />
        </svg>
        <Link2 :size="12" />
      </div>
      <div class="linked-field">
        <span :id="id + '-' + name" class="linked-label">{{ label }}</span>
        <div class="linked-control">
          <slot :name="name" :label="label" :label-id="id + '-' + name" />
        </div>
      </div>
    </template>
  </div>
</template>

<style lang="stylus" scoped>
.linked-fields
  --link-width 22px
  display grid
  grid-template-columns minmax(0, 1fr) var(--link-width) minmax(0, 1fr)
  grid-template-rows auto auto
  row-gap 6px

  &.three-fields
    grid-template-columns repeat(2, minmax(0, 1fr) var(--link-width)) minmax(0, 1fr)

.linked-field
  display grid
  grid-row 1 / span 2
  grid-template-rows subgrid
  min-width 0

.linked-label
  align-self end
  font-size 13px
  font-weight 700

.linked-control
  display grid
  min-width 0
  border 1px solid var(--field-edge)
  border-radius 9px
  background var(--panel)

  > :deep(*)
    --field-edge transparent

.field-link
  position relative
  z-index 1
  display grid
  grid-row 2
  place-items center
  align-self center
  height 24px
  color var(--muted)
  pointer-events none

  .link-outline
    position absolute
    inset 0 -1px
    width calc(100% + 2px)
    height 100%

  svg:not(.link-outline)
    position relative
</style>
