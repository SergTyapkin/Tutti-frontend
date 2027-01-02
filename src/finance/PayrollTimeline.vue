<script setup>
import { formatMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'
import { salaryParts } from './payrollLabels.js'

defineProps({
  groups: { type: Array, required: true },
  busy: Boolean,
})
defineEmits(['pay'])
</script>

<template>
  <ol class="payroll-timeline" aria-label="Выплаты по датам">
    <li v-for="group in groups" :key="group.day" class="timeline-day">
      <header class="timeline-date">
        <h3><time :datetime="group.day">{{ formatDay(group.day) }}</time></h3>
        <strong>{{ formatMoney(group.amount) }}</strong>
        <small v-if="group.remaining && group.remaining < group.amount">
          Осталось {{ formatMoney(group.remaining) }}
        </small>
      </header>
      <ul class="timeline-payments">
        <li v-for="item in group.items" :key="item.id" class="timeline-payment">
          <div>
            <strong>{{ item.name }}</strong>
            <small>
              {{ salaryParts[item.part] }}
              <template v-if="!item.remaining"> · выплачено</template>
              <template v-else-if="item.remaining < item.amount"> · частично выплачено</template>
            </small>
          </div>
          <strong>{{ formatMoney(item.remaining || item.amount) }}</strong>
          <button
            v-if="item.remaining"
            type="button"
            class="payment-action"
            :disabled="busy"
            @click="$emit('pay', item)"
          >
            Отметить выплату
          </button>
        </li>
      </ul>
    </li>
  </ol>
</template>

<style lang="stylus" scoped>
.payroll-timeline, .timeline-payments
  list-style none
  padding 0
  margin 0

.payroll-timeline
  display grid
  gap 20px
  padding-inline-start 19px
  position relative

  &::before
    content ''
    position absolute
    inset 10px auto 0 4px
    width 1px
    background var(--line)

.timeline-day
  position relative
  min-width 0

  &::before
    content ''
    position absolute
    inset-block-start 8px
    inset-inline-start -18px
    width 7px
    height 7px
    border-radius 50%
    background var(--muted)

.timeline-date
  display flex
  flex-wrap wrap
  align-items baseline
  gap 3px 12px
  margin-block-end 8px

.timeline-payments
  padding 0 12px
  border 1px solid var(--line)
  border-radius 10px
  background var(--neutral-tint)

.timeline-payment
  display grid
  grid-template-columns minmax(0, 1fr) auto minmax(110px, auto)
  align-items center
  gap 4px 12px
  padding-block 9px

  + .timeline-payment
    border-top 1px solid var(--line)

  > strong
    font-variant-numeric tabular-nums

  small
    display block

.timeline-payment small, .timeline-date small, .payment-action
  color var(--muted)

.payment-action
  justify-self end
  font-size 12px
  font-weight 650

  &:hover, &:focus-visible
    color var(--text)

@media (max-width: 470px)
  .timeline-payment
    grid-template-columns minmax(0, 1fr) auto

  .payment-action
    grid-column 1 / -1
</style>
