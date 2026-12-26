<script setup>
import { computed } from 'vue'
import { ChevronRight, ContactRound, ListFilter, UsersRound, Bot, CalendarClock, Star } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const options = [
  { value: 'system', label: 'Как на устройстве' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
]
const theme = computed(() => state.session?.theme || 'system')

function chooseTheme(value) {
  const session = state.session
  const previous = session.theme
  if (value === previous) return

  submit(async () => {
    session.theme = value
    try {
      await state.request('/account/theme', { method: 'PUT', body: { theme: value } })
    } catch (reason) {
      session.theme = previous
      throw reason
    }
  })
}
</script>

<template>
  <section class="page">
    <header class="page-header"><h1>Настройки</h1></header>
    <div class="preferences">
      <fieldset class="theme-setting" :disabled="busy">
        <legend>Оформление</legend>
        <div class="theme-options">
          <label v-for="option in options" :key="option.value" class="theme-option">
            <input
              class="sr-only"
              type="radio"
              name="theme"
              :value="option.value"
              :checked="theme === option.value"
              @change="chooseTheme(option.value)"
            >
            <span class="theme-preview" :data-mode="option.value" aria-hidden="true">
              <span class="preview-sidebar" />
              <span class="preview-content"><i /><i /><i /></span>
            </span>
            <span>{{ option.label }}</span>
          </label>
        </div>
        <p v-if="error" class="alert" role="alert">{{ error }}</p>
      </fieldset>
      <button class="result" @click="state.navigate('/account')"><ContactRound /> Мой аккаунт <ChevronRight /></button>
      <button
        v-if="state.session.employee.bookable || state.can('team.manage')"
        class="result"
        @click="state.open('reviews')"
      >
        <Star /> Отзывы о занятиях <ChevronRight />
      </button>
      <button v-if="state.can('positions.manage')" class="result" @click="state.navigate('/settings/bots')"><Bot /> Боты Telegram и MAX <ChevronRight /></button>
      <button v-if="state.can('positions.manage')" class="result" @click="state.open('skillLevels')"><ListFilter /> Уровни подготовки <ChevronRight /></button>
      <template v-if="state.can('team.manage')">
        <button class="result" @click="state.navigate('/positions')"><UsersRound /> Должности и доступы <ChevronRight /></button>
      </template>
      <template v-if="state.scope('team.manage') === 'organization'">
        <button class="result" @click="state.open('subjects')"><ListFilter /> Направления занятий <ChevronRight /></button>
        <button class="result" @click="state.open('capacity')"><ListFilter /> Лимиты занятий <ChevronRight /></button>
        <button class="result" @click="state.open('bookingPolicy')"><CalendarClock /> Самостоятельная запись <ChevronRight /></button>
      </template>
    </div>
  </section>
</template>

<style lang="stylus" scoped>
.theme-setting
  max-width 500px
  margin-bottom 16px
  min-width 0

  legend
    font-weight 750
    margin-bottom 8px

.theme-options
  display grid
  grid-template-columns repeat(3, minmax(0, 1fr))
  gap 8px

.theme-option
  display grid
  gap 5px
  padding 6px
  border 1px solid var(--line)
  border-radius 8px
  text-align center
  font-size 12px
  cursor pointer
  transition border-color .15s, background-color .15s

  &:hover
    background var(--neutral-tint)

  &:has(input:checked)
    border-color var(--accent)

  &:has(input:focus-visible)
    outline 2px solid var(--accent)
    outline-offset 2px

.theme-preview
  --page #fafafa
  --sidebar #e3e5e9
  --card #d7dbe3
  display grid
  grid-template-columns 24% 1fr
  min-height 46px
  aspect-ratio 2 / 1
  overflow hidden
  border-radius 4px
  background var(--page)
  border 1px solid #80859242

  &[data-mode='dark']
    --page #22252d
    --sidebar #13151a
    --card #434a58

  &[data-mode='system']
    --page linear-gradient(to right, #fafafa 50%, #22252d 50%)
    --card #7b8290

.preview-sidebar
  background var(--sidebar)
  margin 3px
  border-radius 3px

.preview-content
  display grid
  align-content center
  gap 4px
  padding 6px 12%

  i
    display block
    height 5px
    border-radius 2px
    background var(--card)

    &:first-child
      width 65%
      background #ff7827
</style>
