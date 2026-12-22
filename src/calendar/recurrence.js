import { changeDay } from '../shared/time.js'

export const MAX_SERIES_DAYS = 366
export const MAX_OCCURRENCES = 100

export function weekday(day) {
  return (new Date(day + 'T12:00Z').getUTCDay() + 6) % 7
}

export function recurrenceDates(firstDay, { unit, interval, weekdays }) {
  if (!Number.isInteger(interval) || interval < 1 || interval > 52) return []

  const firstWeekday = weekday(firstDay)
  if (unit === 'weeks' && !weekdays.includes(firstWeekday)) return []

  const dates = []
  for (let offset = 0; offset <= MAX_SERIES_DAYS; offset++) {
    const weekdayOffset = firstWeekday + offset
    const matches = unit === 'days'
      ? offset % interval === 0
      : Math.floor(weekdayOffset / 7) % interval === 0 && weekdays.includes(weekdayOffset % 7)
    if (matches) dates.push(changeDay(firstDay, offset))
  }
  return dates
}
