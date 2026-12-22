import { describe, expect, it } from 'vitest'
import { recurrenceDates } from './recurrence.js'

describe('recurrenceDates', () => {
  it('includes the first lesson in a daily series across a leap day', () => {
    const dates = recurrenceDates('2028-02-27', { unit: 'days', interval: 2, weekdays: [] })

    expect(dates.slice(0, 4)).toEqual([
      '2028-02-27', '2028-02-29', '2028-03-02', '2028-03-04',
    ])
    expect(dates.at(-1)).toBe('2029-02-27')
  })

  it('skips whole calendar weeks for a two-week interval with multiple weekdays', () => {
    const dates = recurrenceDates('2026-03-04', { unit: 'weeks', interval: 2, weekdays: [0, 2, 4] })

    expect(dates.slice(0, 5)).toEqual([
      '2026-03-04', '2026-03-06', '2026-03-16', '2026-03-18', '2026-03-20',
    ])
  })

  it('requires the first lesson weekday and a valid interval', () => {
    expect(recurrenceDates('2026-03-04', { unit: 'weeks', interval: 1, weekdays: [0, 4] })).toEqual([])
    expect(recurrenceDates('2026-03-04', { unit: 'days', interval: 0, weekdays: [] })).toEqual([])
  })
})
