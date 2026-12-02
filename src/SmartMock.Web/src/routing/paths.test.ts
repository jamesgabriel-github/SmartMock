import { describe, expect, it } from 'vitest'
import { safeNext } from './paths'

describe('safeNext', () => {
  it('keeps a page on this site', () => {
    expect(safeNext('/banks/12?tab=generate')).toBe('/banks/12?tab=generate')
  })

  it.each([null, '', 'banks', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/.//evil.example'])(
    'ignores %j',
    (next) => {
      expect(safeNext(next)).toBeNull()
    },
  )
})
