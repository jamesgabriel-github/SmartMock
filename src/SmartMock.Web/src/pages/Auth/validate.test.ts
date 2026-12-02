import { describe, expect, it } from 'vitest'
import { ageOn, emptyDraft, firstProblem, manilaToday } from './validate'

describe('ageOn', () => {
  it.each([
    ['2013-12-02', '2026-12-01', 12],
    ['2013-12-02', '2026-12-02', 13],
    ['2012-02-29', '2025-02-27', 12],
    ['2012-02-29', '2025-02-28', 13],
    ['2012-02-29', '2028-02-29', 16],
  ])('born %s is %s old', (birthdate, day, age) => {
    expect(ageOn(birthdate, day)).toBe(age)
  })
})

describe('firstProblem', () => {
  const good = { ...emptyDraft, displayName: 'Ana', email: 'ana@example.com', password: 'password1', birthdate: '2008-06-12' }
  const today = '2026-12-02'

  it('is nothing when everything is right', () => {
    expect(firstProblem('signup', good, today)).toBeNull()
  })

  it.each([
    [{ birthdate: '2999-01-01' }, 'birthdate_invalid'],
    [{ birthdate: '1850-01-01' }, 'birthdate_invalid'],
    [{ birthdate: '2013-12-03' }, 'too_young'],
    [{ displayName: 'x'.repeat(61) }, 'name_too_long'],
  ])('finds %o', (change, code) => {
    expect(firstProblem('signup', { ...good, ...change }, today)).toBe(code)
  })

  it('uses the date in Manila', () => {
    expect(manilaToday(new Date('2026-12-01T16:00:00Z'))).toBe('2026-12-02')
  })
})
