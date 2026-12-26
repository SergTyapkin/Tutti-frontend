<script setup>
import ActionIcon from '../shared/ActionIcon.vue'
import { onMounted, ref } from 'vue'
import { ArrowRight, CalendarDays } from '@lucide/vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'
import { balanceLabels, formatMoney } from '../shared/money.js'
import { formatDay } from '../shared/time.js'

const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const dashboard = ref(null)
const cancelling = ref(null)
const review = ref(null)
const statusNames = { attended: 'Пришёл', missed: 'Пропустил', excused: 'Отменено' }
const membershipStates = { active: 'Активен', frozen: 'Заморожен', expired: 'Истёк', returned: 'Возвращён и закрыт' }

onMounted(() => submit(async () => { dashboard.value = await state.request('/portal') }))

function day(value) {
  return new Date(value).toLocaleDateString('ru-RU', { dateStyle: 'medium', timeZone: state.session.timezone })
}

function time(value) {
  return new Date(value).toLocaleTimeString('ru-RU', { timeStyle: 'short', timeZone: state.session.timezone })
}

function moreEntries() {
  submit(async () => {
    const balance = dashboard.value.balance
    const result = await state.request('/portal/balance?offset=' + balance.entries.length)
    dashboard.value.balance = { ...result, entries: [...balance.entries, ...result.entries] }
  })
}

function moreLessons() {
  submit(async () => {
    const result = await state.request('/portal?offset=' + dashboard.value.history.length)
    dashboard.value.history.push(...result.history)
    dashboard.value.more = result.more
  })
}

function moreUpcoming() {
  submit(async () => {
    const result = await state.request('/portal?upcoming_offset=' + dashboard.value.upcoming.length)
    dashboard.value.upcoming.push(...result.upcoming)
    dashboard.value.more_upcoming = result.more_upcoming
  })
}

function cancelBooking(id) {
  submit(async () => {
    await state.request('/portal/bookings/' + id, { method: 'DELETE' })
    cancelling.value = null
    dashboard.value = await state.request('/portal')
  })
}

function editReview(item) {
  review.value = { id: item.id, rating: item.review?.rating ?? 0, comment: item.review?.comment ?? '' }
}

function saveReview(item) {
  submit(async () => {
    const { rating, comment } = review.value
    item.review = await state.request('/portal/bookings/' + item.id + '/review', {
      method: 'PUT', body: { rating, comment },
    })
    review.value = null
  })
}
</script>

<template>
  <section class="client-dashboard form">
    <h1>{{ dashboard?.name || state.session.name }}</h1>
    <RouterLink class="primary booking-link" to="/cabinet/book">Записаться на занятие <ArrowRight :size="18" /></RouterLink>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <div v-if="dashboard" class="client-summary">
      <section class="form client-card">
        <h2>Баланс</h2>
        <strong class="balance-amount">{{ formatMoney(dashboard.balance.amount) }}</strong>
        <p>Пропуски · {{ dashboard.balance.misses }}</p>
        <p v-if="dashboard.balance.price > 0">
          Уроков на свободном балансе · {{ Math.max(0, Math.floor(dashboard.balance.amount / dashboard.balance.price)) }}
        </p>
        <details v-if="dashboard.balance.entries.length">
          <summary>История баланса</summary>
          <ul class="results">
            <li v-for="entry in dashboard.balance.entries" :key="entry.id" class="result">
              <span>{{ balanceLabels[entry.kind] }}{{ entry.membership ? ' · ' + entry.membership : '' }}<small>{{ day(entry.created_at) }}</small></span>
              <strong v-if="entry.amount">{{ formatMoney(entry.amount) }}</strong>
              <small v-if="entry.misses">Пропуски {{ entry.misses }}</small>
            </li>
          </ul>
          <button
            v-if="dashboard.balance.more"
            class="link"
            :disabled="busy"
            @click="moreEntries"
          >
            Показать ещё
          </button>
        </details>
      </section>
      <section class="form client-card">
        <h2>Ближайшие занятия</h2>
        <p v-if="!dashboard.upcoming.length" class="muted">У вас пока нет предстоящих занятий.</p>
        <ul v-else class="results">
          <li v-for="item in dashboard.upcoming" :key="item.id" class="form client-lesson">
            <div class="result">
              <CalendarDays :size="18" />
              <span>{{ item.subject }}<small>{{ item.teacher }}</small></span>
              <small>{{ day(item.start) }} · {{ time(item.start) }}–{{ time(item.end) }}</small>
            </div>
            <Transition name="fade" mode="out-in">
              <div v-if="cancelling === item.id" class="actions">
                <button class="secondary" :disabled="busy" @click="cancelling = null">Оставить запись</button>
                <button class="danger" :disabled="busy" @click="cancelBooking(item.id)">Подтвердить отмену</button>
              </div>
              <div v-else-if="item.can_move || item.can_cancel" class="actions">
                <RouterLink v-if="item.can_move" class="link" :to="{ path: '/cabinet/book', query: { move: item.id } }">Перенести</RouterLink>
                <button
                  v-if="item.can_cancel"
                  class="link"
                  :disabled="busy"
                  @click="cancelling = item.id"
                >
                  Отменить запись
                </button>
              </div>
            </Transition>
          </li>
        </ul>
        <button
          v-if="dashboard.more_upcoming"
          class="link"
          :disabled="busy"
          @click="moreUpcoming"
        >
          Показать ещё
        </button>
      </section>
      <section v-if="dashboard.memberships.length" class="form client-card">
        <h2>Абонементы</h2>
        <div v-for="item in dashboard.memberships" :key="item.id">
          <strong>{{ item.name }} · {{ membershipStates[item.status] }}</strong>
          <p>До {{ formatDay(item.valid_until || item.expires_on, { dateStyle: 'medium' }) }}</p>
          <p>Остаток {{ formatMoney(item.amount) }} · пропуски {{ item.misses }}</p>
          <p v-if="item.status === 'active'">Уроков в абонементе · {{ item.remaining_lessons }}</p>
        </div>
      </section>
      <section class="form client-card">
        <h2>История занятий</h2>
        <p v-if="!dashboard.history.length" class="muted">История занятий пока пуста.</p>
        <ul v-else class="results">
          <li v-for="item in dashboard.history" :key="item.id" class="form client-lesson">
            <div class="result">
              <span>{{ item.subject }}<small>{{ item.teacher }} · {{ day(item.start) }}</small></span>
              <small>{{ statusNames[item.status] || 'Ожидает отметки' }}</small>
            </div>
            <template v-if="item.status === 'attended'">
              <form v-if="review?.id === item.id" class="form" @submit.prevent="saveReview(item)">
                <fieldset class="rating">
                  <legend>Оценка</legend>
                  <button
                    v-for="value in 5"
                    :key="value"
                    type="button"
                    :aria-label="value + ' из 5'"
                    :aria-pressed="review.rating === value"
                    :class="{ chosen: review.rating >= value }"
                    @click="review.rating = value"
                  >
                    ★
                  </button>
                </fieldset>
                <label>Комментарий <textarea v-model="review.comment" maxlength="1500" rows="3" /></label>
                <div class="actions">
                  <button type="button" class="secondary" @click="review = null">Отмена</button>
                  <button class="primary" :disabled="busy || !review.rating">Сохранить отзыв</button>
                </div>
              </form>
              <div v-else class="form client-lesson">
                <small v-if="item.review">Ваша оценка · {{ item.review.rating }} из 5</small>
                <p v-if="item.review?.comment">{{ item.review.comment }}</p>
                <ActionIcon v-if="item.review" label="Изменить отзыв" @click="editReview(item)" />
                <button v-else class="link" @click="editReview(item)">+ отзыв</button>
              </div>
            </template>
          </li>
        </ul>
        <button
          v-if="dashboard.more"
          class="link"
          :disabled="busy"
          @click="moreLessons"
        >
          Показать ещё
        </button>
      </section>
    </div>
    <p v-else-if="busy" class="muted">Загрузка кабинета…</p>
  </section>
</template>

<style lang="stylus" scoped>
.client-dashboard
  padding-block 24px

.booking-link
  display inline-flex
  gap 8px
  align-items center
  justify-self start

.client-summary
  display grid
  grid-template-columns repeat(auto-fit, minmax(280px, 1fr))
  gap 14px
  align-items start

.client-card
  border 1px solid var(--line)
  border-radius 12px
  padding 15px
  gap 9px

.balance-amount
  font-size 24px

.client-lesson
  gap 4px

.rating
  button
    color var(--muted)
    padding 5px 8px
    font-size 20px

    &.chosen
      color var(--accent)

@media (max-width: 640px)
  .client-summary
    grid-template-columns minmax(0, 1fr)
</style>
