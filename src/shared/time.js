export function dayInZone(zone, now = new Date()) {
  const format = new Intl.DateTimeFormat('sv-SE', {
    timeZone: zone,
    dateStyle: 'short',
  })
  return format.format(now)
}

export function changeDay(day, offset) {
  const date = new Date(day + 'T12:00:00Z')
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

export function formatDay(day, options = { day: 'numeric', month: 'long' }) {
  return new Date(day + 'T12:00:00Z').toLocaleDateString('ru-RU', {
    ...options,
    timeZone: 'UTC',
  })
}

export function minutes(clock) {
  const [hour, minute] = clock.split(':').map(Number)
  return hour * 60 + minute
}

export function clockAt(hour) {
  return String(hour).padStart(2, '0') + ':00'
}

export function hourRange(first, last) {
  return {
    start: clockAt(Math.min(first, last)),
    end: clockAt(Math.max(first, last) + 1),
  }
}

export function shortTime(value) {
  return value?.slice(0, 5) || ''
}
