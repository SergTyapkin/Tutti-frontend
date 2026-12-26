<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { computed, onMounted, ref } from 'vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const client = state.session.kind === 'client'
const payroll = state.can('payroll.manage')
const settings = ref(null)
const events = ref([])
const reminders = ref([])
const saved = ref(false)
const units = [
  { value: '1', label: 'Минуты' },
  { value: '60', label: 'Часы' },
  { value: '1440', label: 'Дни' },
]
const modes = [
  { value: 'off', label: 'Не отправлять' },
  { value: 'evening', label: 'Вечером накануне' },
  { value: 'morning', label: 'Утром рабочего дня' },
]
const priorities = [
  { value: 'all', label: 'Все уведомления о задачах' },
  { value: 'important', label: 'Только задачи со сроком' },
]
const statuses = { pending: 'В очереди', sent: 'Отправлено', failed: 'Сбой доставки', skipped: 'Пропущено' }
const invalidReminders = computed(() => reminders.value.some(({ value, unit }) => {
  const minutes = Number(value) * Number(unit)
  return !Number.isInteger(minutes) || minutes < 1 || minutes > 43_200
}))
const validClock = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value || '')
const invalidTime = computed(() => !client && settings.value?.digest_mode !== 'off' && !validClock(settings.value?.digest_at))
let index = 0

function populate(data) {
  settings.value = data
  if (!client) {
    settings.value.digest_at = settings.value.digest_at.slice(0, 5)
    return
  }
  reminders.value = data.reminder_minutes.map(minutes => {
    const unit = minutes % 1440 === 0 ? 1440 : minutes % 60 === 0 ? 60 : 1
    return { id: ++index, value: minutes / unit, unit: String(unit) }
  })
}

onMounted(() => submit(async () => {
  const data = await state.request('/account/notifications')
  populate(data.settings)
  events.value = data.events
}))

function save() {
  if (invalidReminders.value || invalidTime.value) return
  saved.value = false
  submit(async () => {
    const body = client
      ? { reminder_minutes: reminders.value.map(({ value, unit }) => Number(value) * Number(unit)) }
      : { ...settings.value, digest_at: validClock(settings.value.digest_at) ? settings.value.digest_at : '08:00' }
    const result = await state.request('/account/notifications', { method: 'PUT', body })
    populate(result.settings)
    saved.value = true
  })
}

function timestamp(value) {
  return new Date(value).toLocaleString('ru-RU', {
    dateStyle: 'short', timeStyle: 'short', timeZone: state.session.timezone,
  })
}
</script>

<template>
  <section class="form notification-settings">
    <h2>Уведомления</h2>
    <form v-if="settings" class="form" @submit.prevent="save">
      <template v-if="client">
        <h3>Напоминания о занятиях</h3>
        <p v-if="!reminders.length" class="muted">Напоминания выключены.</p>
        <TransitionGroup name="rows">
          <div v-for="(item, position) in reminders" :key="item.id" class="reminder-row">
            <label>
              За сколько
              <input
                v-model="item.value"
                type="number"
                min="1"
                step="1"
                :aria-label="'Напоминание ' + (position + 1)"
                required
              >
            </label>
            <ChoiceMenu v-model="item.unit" label="Единица времени" :options="units" />
            <ActionIcon remove label="Удалить напоминание" @click="reminders.splice(position, 1)" />
          </div>
        </TransitionGroup>
        <button
          type="button"
          class="link"
          :disabled="reminders.length >= 12"
          @click="reminders.push({ id: ++index, value: 1, unit: '60' })"
        >
          + напоминание
        </button>
        <p v-if="invalidReminders" class="muted">Укажите срок от минуты до 30 дней.</p>
      </template>
      <template v-else>
        <template v-if="state.session.employee.bookable">
          <div class="field">
            Сводка расписания
            <ChoiceMenu v-model="settings.digest_mode" label="Отправка сводки" :options="modes" />
          </div>
          <label v-if="settings.digest_mode !== 'off'">Время отправки
            <input
              v-model.trim="settings.digest_at"
              placeholder="08:00"
              maxlength="5"
              required
            >
          </label>
          <label class="inline"><input v-model="settings.schedule_changes" type="checkbox"> Изменения в расписании</label>
        </template>
        <label class="inline"><input v-model="settings.task_notifications" type="checkbox"> Уведомления о задачах</label>
        <div v-if="settings.task_notifications" class="field">
          Задачи в Telegram
          <ChoiceMenu v-model="settings.telegram_tasks" label="Важность задач в Telegram" :options="priorities" />
        </div>
        <label v-if="payroll" class="inline">
          <input v-model="settings.payroll_notifications" type="checkbox"> Напоминания о выплатах
        </label>
      </template>
      <button class="secondary" :disabled="busy || invalidReminders || invalidTime">Сохранить уведомления</button>
    </form>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-else-if="saved" class="success" role="status">Настройки уведомлений сохранены.</p>
    <details v-if="events.length">
      <summary>История уведомлений</summary>
      <ul class="results">
        <li v-for="item in events" :key="item.id" class="notification-item">
          <p>{{ item.text }}</p>
          <small class="muted">{{ timestamp(item.at) }}</small>
          <small v-for="channel in item.channels" :key="channel.provider" class="muted">
            {{ channel.provider === 'telegram' ? 'Telegram' : 'MAX' }} · {{ statuses[channel.state] }}
          </small>
        </li>
      </ul>
    </details>
  </section>
</template>

<style lang="stylus" scoped>
.notification-settings
  padding-block 10px

.reminder-row
  display grid
  grid-template-columns minmax(65px, 1fr) minmax(96px, 1fr) auto
  align-items end
  gap 8px
  max-width 460px

  > .link
    padding-bottom 10px

.notification-item
  display grid
  padding 8px 0
  border-bottom 1px solid var(--line)

  p
    white-space pre-line
</style>
