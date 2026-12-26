<script setup>
import { reactive, ref, watch } from 'vue'
import LinkedFields from '../shared/LinkedFields.vue'
import { moneyInput, parseMoney } from '../shared/money.js'
import { newId } from '../shared/id.js'

const props = defineProps({
  price: { type: Number, default: null },
  incomeOption: { type: Boolean, default: true },
  initial: { type: Object, default: null },
})
const result = defineModel({ type: Object, default: null })
const requestId = newId()
const excluded = ref(props.initial?.excluded_from_income ?? false)
const misses = ref(String(props.initial?.misses ?? ''))
const invalid = ref(false)
const values = reactive({
  amount: props.initial?.amount ? moneyInput(props.initial.amount) : '',
  quantity: props.initial?.quantity ? String(props.initial.quantity) : '',
  price: props.initial?.price || props.price ? moneyInput(props.initial?.price || props.price) : '',
})
let editable = values.amount ? ['amount', 'quantity'] : values.price ? ['price'] : []
const fields = [
  { name: 'amount', label: 'Сумма, ₽' },
  { name: 'quantity', label: 'Кол-во занятий' },
  { name: 'price', label: 'Цена занятия, ₽' },
]

function read(name) {
  if (name !== 'quantity') return parseMoney(values[name])
  const parsed = Number(values.quantity)
  return /^\d+$/.test(values.quantity) && Number.isSafeInteger(parsed) && parsed <= 100_000 ? parsed : null
}

function publish() {
  const amount = read('amount')
  const quantity = read('quantity')
  const price = read('price')
  const allowance = Number(misses.value)
  const validAllowance = /^\d{0,6}$/.test(misses.value) && allowance <= 100_000
  const validAmount = amount && quantity && price && Math.round(amount / quantity) === price
  const onlyMisses = !values.amount && !values.quantity && allowance > 0
  invalid.value = !validAllowance || (editable.length === 2 && !validAmount && !onlyMisses)
  result.value = validAllowance && (validAmount || onlyMisses) ? {
    request_id: requestId,
    amount: validAmount ? amount : 0,
    quantity: validAmount ? quantity : 0,
    price: validAmount ? price : 0,
    misses: allowance,
    excluded_from_income: excluded.value,
  } : null
}

function change(name, value) {
  values[name] = value
  editable = [...editable.filter(key => key !== name), name].slice(-2)
  if (editable.length === 2) {
    const target = fields.find(field => !editable.includes(field.name)).name
    if (editable.every(key => read(key) > 0)) {
      if (target === 'amount') values.amount = moneyInput(read('quantity') * read('price'))
      if (target === 'price') values.price = moneyInput(Math.round(read('amount') / read('quantity')))
      if (target === 'quantity') {
        const quantity = Math.round(read('amount') / read('price'))
        values.quantity = quantity > 0 && Math.round(read('amount') / quantity) === read('price')
          ? String(quantity)
          : ''
      }
    } else {
      values[target] = ''
    }
  }
  publish()
}

watch([excluded, misses], publish)
</script>

<template>
  <div class="form">
    <LinkedFields :fields="fields">
      <template v-for="field in fields" #[field.name]="{ labelId }" :key="field.name">
        <input
          :value="values[field.name]"
          :inputmode="field.name === 'quantity' ? 'numeric' : 'decimal'"
          :aria-labelledby="labelId"
          @input="change(field.name, $event.target.value)"
        >
      </template>
    </LinkedFields>
    <p v-if="invalid" class="muted">Проверьте сумму, цену и целое число занятий и пропусков.</p>
    <label>Добавить пропуски
      <input v-model="misses" inputmode="numeric" placeholder="0">
    </label>
    <label v-if="incomeOption" class="inline">
      <input v-model="excluded" type="checkbox">
      Не учитывать в доходах
    </label>
  </div>
</template>
