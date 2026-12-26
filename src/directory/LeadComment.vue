<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { Check, LoaderCircle } from '@lucide/vue'
import { errorText } from '../shared/api.js'
import { useWorkspace } from '../workspace.js'

const props = defineProps({
  leadId: { type: String, required: true },
  comment: { type: String, default: '' },
  editable: Boolean,
})
const emit = defineEmits(['saved'])
const state = useWorkspace()
const text = ref(props.comment)
const status = ref('')
const error = ref('')
let saved = props.comment
let timer
let saving = false

function change(event) {
  text.value = event.target.value
  status.value = saving ? 'saving' : ''
  error.value = ''
  clearTimeout(timer)
  timer = setTimeout(save, 450)
}

async function save() {
  clearTimeout(timer)
  if (!props.editable || saving || text.value === saved) return

  const comment = text.value
  saving = true
  status.value = 'saving'
  error.value = ''
  try {
    const result = await state.request('/leads/' + props.leadId + '/comment', {
      method: 'PUT',
      body: { comment, previous: saved },
    })
    saved = result.comment
    emit('saved', saved)
    status.value = text.value === saved ? 'saved' : ''
  } catch (reason) {
    if (reason.status === 409 && typeof reason.detail?.comment === 'string') {
      saved = reason.detail.comment
      emit('saved', saved)
    }
    status.value = 'error'
    error.value = errorText(reason)
  } finally {
    saving = false
    if (status.value !== 'error' && text.value !== saved) void save()
  }
}

onBeforeUnmount(() => { if (status.value !== 'error') void save() })
</script>

<template>
  <label class="lead-comment">
    Комментарий
    <span class="lead-comment-input">
      <textarea
        :value="text"
        rows="3"
        maxlength="4000"
        :readonly="!editable"
        @input="change"
        @blur="save"
      />
      <span class="lead-comment-status" role="status">
        <LoaderCircle
          v-if="status === 'saving'"
          class="lead-saving"
          :size="16"
          aria-label="Сохраняется"
        />
        <Check v-else-if="status === 'saved'" :size="16" aria-label="Сохранено" />
      </span>
    </span>
  </label>
  <div v-if="error" class="form">
    <p class="alert" role="alert">{{ error }}</p>
    <button type="button" class="link" @click="save">Повторить сохранение</button>
  </div>
</template>

<style lang="stylus" scoped>
.lead-comment-input
  position relative
  display grid

  textarea
    padding-right 30px

.lead-comment-status
  position absolute
  top 8px
  right 8px
  color var(--success)
  pointer-events none

.lead-saving
  color var(--muted)
  animation lead-spin .8s linear infinite

@keyframes lead-spin
  to
    transform rotate(360deg)

@media (prefers-reduced-motion: reduce)
  .lead-saving
    animation none
</style>
