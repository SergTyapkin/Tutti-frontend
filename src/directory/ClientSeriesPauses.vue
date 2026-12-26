<script setup>
import { computed, onMounted, ref } from 'vue'
import { formatDay } from '../shared/time.js'
import { useSubmission } from '../shared/useSubmission.js'
import { useWorkspace } from '../workspace.js'

const props = defineProps({ clientId: { type: String, required: true } })
const state = useWorkspace()
const { submit, busy, error } = useSubmission()
const path = '/clients/' + props.clientId + '/series-pauses'
const items = ref([])
const pending = computed(() => items.value.filter(item => !item.resumed_at && item.last_day >= state.today))

async function load() {
  items.value = await state.request(path)
}

onMounted(() => submit(load))

function resume(item) {
  submit(async () => {
    await state.request(path + '/' + item.id + '/resume', { method: 'POST' })
    await Promise.all([load(), state.load()])
  })
}
</script>

<template>
  <section v-if="pending.length || error" class="form">
    <p v-if="error" class="alert" role="alert">{{ error }}</p>
    <ul v-if="pending.length" class="results">
      <li v-for="item in pending" :key="item.id" class="result">
        <span>{{ formatDay(item.first_day) }} — {{ formatDay(item.last_day) }}</span>
        <button
          class="link"
          :disabled="busy"
          @click="resume(item)"
        >
          Возобновить регулярные занятия
        </button>
      </li>
    </ul>
  </section>
</template>
