<script setup>
defineProps({ row: { type: Object, required: true } })

const percent = new Intl.NumberFormat('ru-RU', { style: 'percent', maximumFractionDigits: 1 })

function conversion(number, total) {
  return total ? percent.format(number / total) : '—'
}
</script>

<template>
  <div class="result conversion-row">
    <span>{{ row.leads }} лидов</span>
    <span>Лид → ученик · {{ row.students }} из {{ row.leads }} · {{ conversion(row.students, row.leads) }}</span>
    <span>Лид → запись на пробное · {{ row.trial_booked }} из {{ row.leads }} · {{ conversion(row.trial_booked, row.leads) }}</span>
    <span>Запись на пробное → продажа · {{ row.trial_sold }} из {{ row.trial_booked }} · {{ conversion(row.trial_sold, row.trial_booked) }}</span>
  </div>
</template>

<style lang="stylus" scoped>
.conversion-row
  flex-wrap wrap
</style>
