export async function openBooking(state, occurrence, returnTo) {
  await state.navigate('/')
  await state.load(occurrence.day)
  const booking = state.calendar?.appointments.find(item => item.id === occurrence.id)
  if (booking) state.open('booking', { ...booking, returnTo })
  else if (!state.error) state.error = 'Эта запись больше не доступна.'
}
