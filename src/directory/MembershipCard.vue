<script setup>
import { ref } from 'vue'
import ActionIcon from '../shared/ActionIcon.vue'
import DeadlinePicker from '../tasks/DeadlinePicker.vue'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'
import { formatMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'

const props = defineProps({
  item: { type: Object, required: true },
  clientId: { type: String, required: true },
  editable: Boolean,
  archived: Boolean,
})
const emit = defineEmits(['changed'])
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const draft = ref(null)
const deleting = ref(false)
const statuses = { active: 'Действует', frozen: 'Заморожен', expired: 'Истёк', returned: 'Возвращён' }
const dateStyle = { dateStyle: 'medium' }

function endpoint() {
  return '/clients/' + props.clientId + '/memberships/' + props.item.id
}

function edit() {
  draft.value = { name: props.item.name, expires_on: props.item.expires_on }
}

function save() {
  submit(async () => {
    await state.request(endpoint(), { method: 'PUT', body: draft.value })
    draft.value = null
    emit('changed')
  })
}

function remove() {
  submit(async () => {
    await state.request(endpoint(), { method: 'DELETE' })
    emit('changed')
  })
}
</script>

<template>
  <article :id="'membership-' + item.id" class="form membership-card" :class="{ 'is-archived': archived }">
    <header class="membership-header">
      <div class="membership-heading">
        <span class="membership-status" :data-status="item.status">{{ statuses[item.status] }}</span>
        <strong>{{ item.name }}</strong>
      </div>
      <div v-if="editable && !draft && !deleting" class="membership-tools">
        <ActionIcon label="Изменить абонемент" :disabled="busy" @click="edit" />
        <ActionIcon
          remove
          label="Удалить абонемент"
          :disabled="busy"
          @click="deleting = true"
        />
      </div>
    </header>
    <Transition name="fade" mode="out-in">
      <form v-if="draft" class="form" @submit.prevent="save">
        <label>Название <input v-model.trim="draft.name" maxlength="120" required></label>
        <DeadlinePicker
          :date="draft.expires_on"
          field="Дата окончания абонемента"
          mode="date"
          @save="draft.expires_on = $event"
        />
        <div class="actions">
          <button type="button" class="secondary" @click="draft = null">Отмена</button>
          <button class="primary" :disabled="busy || draft.expires_on <= item.starts_on">Сохранить</button>
        </div>
      </form>
      <div v-else-if="deleting" class="form">
        <p>Удалить абонемент? Остаток станет недоступен. Продажа и операции сохранятся в истории.</p>
        <div class="actions">
          <button type="button" class="secondary" @click="deleting = false">Отмена</button>
          <ActionIcon
            remove
            label="Подтвердить удаление абонемента"
            :disabled="busy"
            @click="remove"
          />
        </div>
      </div>
      <div v-else class="form membership-body">
        <small class="muted">До {{ formatDay(item.valid_until || item.expires_on, dateStyle) }}</small>
        <dl class="membership-metrics">
          <div><dt>Остаток</dt><dd>{{ formatMoney(item.amount) }}</dd></div>
          <div><dt>За занятие</dt><dd>{{ formatMoney(item.price) }}</dd></div>
          <div v-if="!archived"><dt>Занятий</dt><dd>{{ item.remaining_lessons }}</dd></div>
          <div>
            <dt>Пропусков осталось</dt>
            <dd>{{ item.misses }}<template v-if="item.granted_misses != null"> из {{ item.granted_misses }}</template></dd>
          </div>
        </dl>
      </div>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </article>
</template>

<style lang="stylus" scoped>
.membership-card
  min-width 0
  gap 9px
  padding 12px
  border 1px solid var(--line)
  border-radius 10px
  background var(--neutral-tint)

  &.is-archived
    background transparent

.membership-header
  display flex
  align-items center
  justify-content space-between
  gap 8px

.membership-heading
  display grid
  justify-items start
  gap 3px
  min-width 0
  overflow-wrap anywhere

.membership-status
  font-size 11px
  color var(--muted)

  &[data-status='active']
    color var(--success)

.membership-tools
  display flex
  gap 2px
  flex none
  transition opacity .15s

@media (hover: hover) and (pointer: fine)
  .membership-card:not(:hover):not(:focus-within) .membership-tools
    opacity 0
    pointer-events none

.membership-body
  gap 7px

.membership-metrics
  display grid
  grid-template-columns repeat(auto-fit, minmax(74px, 1fr))
  gap 8px 10px
  margin 0

  dt
    color var(--muted)
    font-size 11px

  dd
    margin 2px 0 0
    font-weight 650
    font-variant-numeric tabular-nums
</style>
