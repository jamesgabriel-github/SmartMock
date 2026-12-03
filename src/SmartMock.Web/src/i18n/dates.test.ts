import { describe, expect, it } from 'vitest'
import { agoText, dayText, daysAgo, manilaDate, manilaHour, timeText, weekdayText } from './dates'
import { translate, type Translate } from './t'

const at = (utc: string) => new Date(utc)

describe('days in Manila', () => {
  it('turns over at midnight there, not at midnight UTC', () => {
    expect(manilaDate(at('2026-12-01T15:59:00Z'))).toBe('2026-12-01')
    expect(manilaDate(at('2026-12-01T16:00:00Z'))).toBe('2026-12-02')
  })

  it.each([
    ['2026-11-30T16:00:00Z', 0],
    ['2026-12-01T04:00:00Z', 12],
    ['2026-12-01T15:59:00Z', 23],
  ])('reads the hour in Manila at %s as %i', (when, hour) => {
    expect(manilaHour(at(when))).toBe(hour)
  })

  it.each([
    ['en', 'Tuesday, December 1', 'Tue'],
    ['tl', 'Martes, Disyembre 1', 'Mar'],
  ] as const)('writes a day in %s', (language, full, short) => {
    expect(dayText(language, '2026-12-01')).toBe(full)
    expect(weekdayText(language, '2026-12-01')).toBe(short)
  })

  it.each(['en', 'tl'] as const)('shows the time in Manila, in %s', (language) => {
    // The spaces ICU puts in a time differ between versions.
    expect(timeText(language, at('2026-12-01T07:42:00Z'))).toMatch(/^3:42\sPM$/i)
  })

  it.each([
    // 00:30 and 23:30 on the same day in Manila.
    ['2026-12-01T16:30:00Z', '2026-12-02T15:30:00Z', 0],
    // 23:30 and 00:30 the next day.
    ['2026-12-01T15:30:00Z', '2026-12-01T16:30:00Z', 1],
    ['2026-11-28T02:00:00Z', '2026-12-02T02:00:00Z', 4],
  ])('counts calendar days from %s to %s', (then, now, days) => {
    expect(daysAgo(at(then), at(now))).toBe(days)
  })

  it.each([
    ['2026-12-03T01:00:00Z', 'ngayon'],
    ['2026-12-02T01:00:00Z', 'kahapon'],
    ['2026-11-30T01:00:00Z', '3 araw na ang nakalipas'],
    // A device whose clock is behind doesn't get a day in the past.
    ['2026-12-05T01:00:00Z', 'ngayon'],
  ])('writes %s as "%s" in Tagalog', (then, text) => {
    const t: Translate = (key, vars) => translate('tl', key, vars)

    expect(agoText(t, at(then), at('2026-12-03T05:00:00Z'))).toBe(text)
  })
})
