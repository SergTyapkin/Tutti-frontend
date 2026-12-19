import { describe, expect, it } from 'vitest'
import { changeDay, dayInZone, hourRange, minutes } from './time.js'

describe('calendar', () => {
  it('uses the organization’s local date across midnight', () => {
    const now = new Date('2026-12-31T22:45:00Z')
    expect(dayInZone('Europe/Moscow', now)).toBe('2027-01-01')
    expect(dayInZone('America/Chicago', now)).toBe('2026-12-31')
  })

  it('moves through leap days independently of browser timezone', () => {
    expect(changeDay('2028-03-01', -1)).toBe('2028-02-29')
  })

  it('selects full hours in either direction and preserves manual minutes', () => {
    expect(hourRange(10, 10)).toEqual({ start: '10:00', end: '11:00' })
    expect(hourRange(13, 10)).toEqual(hourRange(10, 13))
    expect(minutes('17:35:00')).toBe(1055)
  })
})
