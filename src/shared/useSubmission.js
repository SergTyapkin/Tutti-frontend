import { ref } from 'vue'
import { useWorkspace } from '../workspace.js'
import { errorText } from './api.js'

export function useSubmission() {
  const state = useWorkspace()
  const busy = ref(false)
  const error = ref('')

  async function submit(action) {
    if (busy.value) return
    busy.value = true
    error.value = ''
    try {
      await action()
    } catch (reason) {
      error.value = errorText(reason)
      if (reason.status === 409) await state.load()
    } finally {
      busy.value = false
    }
  }

  return { busy, error, submit }
}
