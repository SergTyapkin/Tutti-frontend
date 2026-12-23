<script setup>
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { errorText } from '../shared/api.js'
import { changeDay, clockAt, formatDay } from '../shared/time.js'
import DayPicker from '../calendar/DayPicker.vue'
import ChoiceMenu from '../shared/ChoiceMenu.vue'
import ClientSlotGrid from './ClientSlotGrid.vue'

const state = useWorkspace()
const route = useRoute()
const { submit, busy, error } = useSubmission()
const confirmation = useTemplateRef('confirmation')
const movingId = typeof route.query.move === 'string' ? route.query.move : ''
const moving = ref(null)
const teacherId = ref(typeof route.query.teacher === 'string' ? route.query.teacher : '')
const mode = ref(teacherId.value ? 'teacher' : 'date')
const day = ref(state.today)
const roster = ref([])
const availability = ref([])
const hour = ref(null)
const selected = ref(null)
const subject = ref('')
const ending = ref('')
const loading = ref(false)
const loadError = ref('')
const warning = ref(false)
const refresh = ref(0)
const byTeacher = computed(() => mode.value === 'teacher')
const experienced = computed(() => roster.value.filter(item => item.last_seen))
const others = computed(() => roster.value.filter(item => !item.last_seen))
const showOthers = ref(!teacherId.value)
const filter = computed(() => byTeacher.value ? teacherId.value : '')
const matching = computed(() => hour.value === null ? [] : availability.value.flatMap(teacher => {
  const interval = teacher.intervals.find(item => item.start === hour.value)
  if (interval) return [{ teacher, ...interval, fixed: true }]
  return teacher.hours.includes(hour.value)
    ? [{ teacher, start: hour.value, end: hour.value + 1, fixed: false }]
    : []
}))
const finishOptions = computed(() => {
  const item = selected.value
  if (!item || item.fixed) return []
  const ends = []
  for (let value = item.start; item.teacher.hours.includes(value); value++) {
    ends.push({ value: String(value + 1), label: clockAt(value + 1) })
  }
  return ends
})
const subjects = computed(() => (selected.value?.teacher.subjects || []).map(name => ({ value: name, label: name })))
const canBook = computed(() => selected.value && (selected.value.fixed || subjects.value.length < 2 || !!subject.value))
const gridSelection = computed(() => selected.value && { ...selected.value, end: Number(ending.value) })

onMounted(() => submit(async () => {
  if (movingId) {
    moving.value = await state.request('/portal/bookings/' + encodeURIComponent(movingId) + '/move')
    teacherId.value = moving.value.teacher
    mode.value = 'teacher'
    return
  }
  roster.value = await state.request('/portal/teachers')
}))

watch([day, filter, mode, refresh, moving], async (_, __, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  selected.value = null
  warning.value = false
  hour.value = null
  loadError.value = ''
  availability.value = []
  if ((movingId && !moving.value) || (byTeacher.value && !teacherId.value)) {
    loading.value = false
    return
  }
  loading.value = true
  const parameters = new URLSearchParams({ day: day.value })
  if (filter.value) parameters.set('employee_id', filter.value)
  try {
    const availabilityPath = movingId ? '/portal/bookings/' + encodeURIComponent(movingId) + '/move-options' : '/portal/availability'
    if (movingId) parameters.delete('employee_id')
    availability.value = await state.request(availabilityPath + '?' + parameters, { signal: controller.signal })
  } catch (reason) {
    if (!controller.signal.aborted) loadError.value = errorText(reason)
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, { immediate: true })

watch([subject, ending], () => { warning.value = false })

function choose(item) {
  if (busy.value) return
  selected.value = item
  ending.value = String(item.end)
  subject.value = item.fixed ? item.instrument || '' : item.teacher.subjects[0] || ''
  warning.value = false
  if (item.teacher.subjects.length > 1 && !item.fixed) subject.value = ''
  void nextTick(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    confirmation.value?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' })
  })
}

function selectTime(value) {
  if (busy.value) return
  hour.value = hour.value === value ? null : value
  selected.value = null
  warning.value = false
}

function move(offset) {
  if (busy.value) return
  const target = changeDay(day.value, offset)
  if (target >= state.today) day.value = target
}

function save(confirmed = false) {
  if (!canBook.value) return
  submit(async () => {
    try {
      const bookingPath = movingId ? '/portal/bookings/' + encodeURIComponent(movingId) + '/move' : '/portal/bookings'
      await state.request(bookingPath, { method: 'POST', body: {
        employee_id: selected.value.teacher.id,
        day: day.value,
        start: clockAt(selected.value.start),
        end: clockAt(Number(ending.value)),
        instrument: subject.value || null,
        confirm_insufficient: confirmed,
      } })
    } catch (reason) {
      if (reason.detail?.code === 'insufficient_balance') {
        warning.value = true
        return
      }
      if (reason.status === 409) refresh.value += 1
      throw reason
    }
    await state.navigate('/cabinet')
  })
}
</script>

<template>
  <section class="client-book form">
    <h1>{{ movingId ? 'Перенос занятия' : 'Запись на занятие' }}</h1>
    <div v-if="!movingId" class="tabs">
      <button :class="{ chosen: byTeacher }" :disabled="busy" @click="mode = 'teacher'">По педагогу</button>
      <button :class="{ chosen: !byTeacher }" :disabled="busy" @click="mode = 'date'">По дате и времени</button>
    </div>
    <Transition name="fade">
      <section v-if="byTeacher && !movingId" class="form">
        <template v-if="experienced.length">
          <h2>Ваши педагоги</h2>
          <div class="teacher-choices">
            <button
              v-for="item in experienced"
              :key="item.id"
              class="secondary"
              :disabled="busy"
              :aria-pressed="teacherId === item.id"
              @click="teacherId = item.id"
            >
              {{ item.name }} <small>{{ formatDay(item.last_seen) }}</small>
            </button>
          </div>
        </template>
        <button v-if="others.length && experienced.length" class="link" @click="showOthers = !showOthers">
          {{ showOthers ? 'Свернуть список' : 'Выбрать другого педагога' }}
        </button>
        <div v-if="others.length && (showOthers || !experienced.length)" class="teacher-choices">
          <button
            v-for="item in others"
            :key="item.id"
            class="secondary"
            :disabled="busy"
            :aria-pressed="teacherId === item.id"
            @click="teacherId = item.id"
          >
            {{ item.name }}
          </button>
        </div>
      </section>
    </Transition>
    <div v-if="!movingId || moving" class="client-date">
      <button
        class="icon"
        aria-label="Предыдущий день"
        :disabled="day <= state.today"
        @click="move(-1)"
      >
        <ChevronLeft />
      </button>
      <DayPicker :date="day" :min-date="state.today" @select="!busy && (day = $event)" />
      <button class="icon" aria-label="Следующий день" @click="move(1)"><ChevronRight /></button>
    </div>
    <p v-if="loading" class="muted" role="status">Загрузка свободного времени…</p>
    <p v-else-if="loadError" class="alert" role="alert">{{ loadError }}</p>
    <p v-else-if="byTeacher && !teacherId" class="muted">Выберите педагога.</p>
    <ClientSlotGrid
      v-else-if="!movingId || moving"
      :teachers="availability"
      :chosen="gridSelection"
      :time="hour"
      @select="choose"
      @select-time="selectTime"
    />
    <section v-if="matching.length && !byTeacher" class="form">
      <h2>Педагоги на {{ clockAt(hour) }}</h2>
      <div class="teacher-choices">
        <button
          v-for="item in matching"
          :key="item.teacher.id"
          class="secondary"
          @click="choose(item)"
        >
          {{ item.teacher.name }}
        </button>
      </div>
    </section>
    <Transition name="fade">
      <form
        v-if="selected"
        ref="confirmation"
        class="form client-confirm"
        @submit.prevent="save()"
      >
        <h2>{{ selected.teacher.name }}</h2>
        <p>{{ formatDay(day) }}, {{ clockAt(selected.start) }}–{{ clockAt(Number(ending)) }}</p>
        <ChoiceMenu
          v-if="finishOptions.length > 1"
          v-model="ending"
          label="Окончание"
          :options="finishOptions"
        />
        <ChoiceMenu
          v-if="!selected.fixed && subjects.length > 1"
          v-model="subject"
          label="Предмет"
          :options="subjects"
        />
        <p v-else-if="subject">{{ subject }}</p>
        <p v-if="warning" class="alert" role="alert">На балансе недостаточно средств. Подтвердить запись?</p>
        <div class="actions">
          <button type="button" class="secondary" @click="selected = null">Отмена</button>
          <button
            v-if="warning"
            type="button"
            class="primary"
            :disabled="busy"
            @click="save(true)"
          >
            {{ movingId ? 'Всё равно перенести' : 'Всё равно записаться' }}
          </button>
          <button v-else class="primary" :disabled="busy || !canBook">
            {{ movingId ? 'Подтвердить перенос' : 'Подтвердить запись' }}
          </button>
        </div>
      </form>
    </Transition>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
  </section>
</template>

<style lang="stylus" scoped>
.client-book
  padding-block 24px

.client-date, .teacher-choices
  display flex
  gap 8px
  flex-wrap wrap
  align-items center

.teacher-choices
  button[aria-pressed='true']
    border-color var(--accent)

  small
    color var(--muted)

.client-confirm
  border 1px solid var(--line)
  border-radius 8px
  padding 12px
</style>
