import { openBooking } from '../calendar/openBooking.js'

export function openTaskTarget(state, task) {
  if (task.source?.kind === 'lead') {
    return state.navigate('/leads', { id: task.source.lead_id })
  }
  if (task.source?.kind === 'appointment' && task.linked_appointment_id) {
    return openBooking(state, { id: task.linked_appointment_id, day: task.linked_day })
  }
  if (task.source?.kind === 'membership') {
    const client = state.client(task.source.client_id)
    if (client) return state.open('clientInfo', { ...client, membershipFocus: task.source.membership_id })
  }
  return state.open('task', task)
}
