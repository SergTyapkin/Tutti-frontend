<script setup>
import { computed, ref } from 'vue'
import { newId } from '../shared/id.js'
import { dayInZone } from '../shared/time.js'
import { formatMoney, moneyInput, parseMoney } from '../shared/money.js'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const state = useWorkspace()
const modal = state.modal
const { item, entry, onSaved } = modal.data
const { submit, busy, error } = useSubmission()
const limit = item.amount - item.payments.reduce((sum, payment) =>
  sum + (payment.id === entry?.id ? 0 : (payment.amount ?? 0)), 0)
const requestId = newId()
const paidOn = entry?.paid_on ?? dayInZone(state.session.timezone)
const partial = ref(false)
const amount = ref(entry?.amount != null ? moneyInput(entry.amount) : '')
const excluded = ref(entry?.excluded_from_expenses ?? false)
const unrecorded = computed(() => entry?.amount === null && !amount.value)
const paymentAmount = computed(() => {
  if (unrecorded.value) return null
  return entry || partial.value ? parseMoney(amount.value) : limit
})
const valid = computed(() => {
  if (unrecorded.value) return true
  const value = paymentAmount.value
  return value > 0 && (partial.value ? value < limit : value <= limit)
})

function save() {
  if (!valid.value) return
  submit(async () => {
    const url = '/payroll/installments/' + item.id + '/payments'
    await state.request(entry ? url + '/' + entry.id : url, {
      method: entry ? 'PUT' : 'POST',
      body: {
        ...(entry ? { version: entry.version } : { request_id: requestId }),
        amount: paymentAmount.value,
        paid_on: paidOn,
        excluded_from_expenses: excluded.value,
      },
    })
    if (state.modal?.key === modal.key) state.close()
    await onSaved()
  })
}
</script>

<template>
  <form class="form" @submit.prevent="save">
    <p v-if="!entry" class="payment-summary">
      {{ partial && !valid ? 'К выплате' : 'Отметить выплаченными' }}
      <strong>{{ formatMoney(valid ? paymentAmount : limit) }}</strong>
    </p>
    <label v-if="!entry" class="inline"><input v-model="partial" type="checkbox"> Выплатить не полностью</label>
    <Transition name="fade">
      <label v-if="entry || partial">Сумма выплаты, ₽
        <input
          v-model.trim="amount"
          inputmode="decimal"
          :placeholder="entry?.amount === null ? 'Отмечено без суммы' : undefined"
          :required="entry?.amount !== null"
        >
      </label>
    </Transition>
    <label class="inline"><input v-model="excluded" type="checkbox"> Не учитывать в расходах</label>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div class="actions">
      <button
        type="button"
        class="secondary"
        :disabled="busy"
        @click="state.close()"
      >
        Отмена
      </button>
      <button class="primary" :disabled="busy || !valid">{{ entry ? 'Сохранить' : 'Отметить выплату' }}</button>
    </div>
  </form>
</template>

<style lang="stylus" scoped>
.payment-summary
  display flex
  flex-wrap wrap
  align-items baseline
  gap 5px 8px

  strong
    font-size 18px
    font-variant-numeric tabular-nums
</style>
