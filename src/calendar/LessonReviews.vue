<script setup>
import { onMounted, ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { useSubmission } from '../shared/useSubmission.js'

const props = defineProps({ bookingId: { type: String, default: '' } })
const state = useWorkspace()
const { submit, error, busy } = useSubmission()
const reviews = ref([])
const more = ref(false)

function load() {
  submit(async () => {
    if (props.bookingId) {
      reviews.value = await state.request('/appointments/' + props.bookingId + '/reviews')
      return
    }
    const result = await state.request('/reviews?offset=' + reviews.value.length)
    reviews.value.push(...result.items)
    more.value = result.more
  })
}

function lessonTime(instant) {
  return new Date(instant).toLocaleString('ru-RU', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: state.session.timezone,
  })
}

onMounted(load)
</script>

<template>
  <section class="form">
    <h3 v-if="bookingId">Отзывы о занятии</h3>
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <p v-else-if="!busy && !reviews.length" class="muted">Отзывов пока нет.</p>
    <ul v-else class="results">
      <li v-for="(item, index) in reviews" :key="item.id || index" class="form">
        <p v-if="item.starts_at">{{ item.subject }} · {{ item.teacher }} · {{ lessonTime(item.starts_at) }}</p>
        <strong>{{ item.rating }} из 5</strong>
        <p v-if="item.comment">{{ item.comment }}</p>
      </li>
    </ul>
    <button
      v-if="more"
      class="link"
      :disabled="busy"
      @click="load"
    >
      Показать ещё
    </button>
  </section>
</template>
