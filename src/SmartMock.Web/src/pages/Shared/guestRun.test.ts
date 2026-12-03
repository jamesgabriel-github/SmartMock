import { describe, expect, it } from 'vitest'
import type { Check, Test } from '../../api/attempts'
import { aResult } from '../../test/results'
import { checkedRun, endedRun, finishedRun, leftRun, seenRun, startedRun } from './guestRun'

const test = { items: [{ position: 1, check: null }], inARow: 0 } as unknown as Test
const check = { position: 1, inARow: 1 } as Check
const running = startedRun('K7QX4M2P', { guestTestId: 'g1', test })
const finished = finishedRun(running, 'g1', aResult())
const ended = endedRun(running, 'g1', { kind: 'expired' })

describe('a guest’s held test', () => {
  it('keeps what was checked', () => {
    expect(checkedRun(running, 'g1', check)).toMatchObject({ test: { inARow: 1, items: [{ check }] } })
  })

  it('isn’t changed by a reply that comes after it has moved on', () => {
    expect(endedRun(finished, 'g1', { kind: 'dead' })).toBe(finished)
    expect(checkedRun(finished, 'g1', check)).toBe(finished)
    expect(checkedRun(ended, 'g1', check)).toBe(ended)
  })

  it('takes a result even if another call said the test was gone', () => {
    expect(finishedRun(ended, 'g1', aResult())).toMatchObject({ stage: 'finished', fresh: true })
  })

  it('isn’t changed by a reply for another test', () => {
    expect(checkedRun(running, 'g0', check)).toBe(running)
    expect(endedRun(running, 'g0', { kind: 'dead' })).toBe(running)
    expect(finishedRun(running, 'g0', aResult())).toBe(running)
    expect(leftRun(running, 'g0')).toBe(running)
    expect(finishedRun(null, 'g1', aResult())).toBeNull()
  })

  it('is fresh until its result has been seen', () => {
    const seen = seenRun(finished, 'g1')

    expect(seen).toMatchObject({ fresh: false })
    expect(seenRun(seen, 'g1')).toBe(seen)
  })
})
