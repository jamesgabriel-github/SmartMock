import { describe, expect, it } from 'vitest'
import { formatCode, readCode, typedCode } from './shareCode'

describe('a share code as it is typed', () => {
  it.each([
    ['k', 'K'],
    ['k7qx', 'K7QX'],
    ['k7qx4', 'K7QX-4'],
    ['K7QX-', 'K7QX'],
    ['k7qx 4m2p', 'K7QX-4M2P'],
    ['k7qx_4m2p!', 'K7QX-4M2P'],
    ['K7QX-4M2PZZZ', 'K7QX-4M2P'],
    // Letters a code never has stay, so they can be seen and put right.
    ['o0i1', 'O0I1'],
  ])('shows "%s" as "%s"', (typed, shown) => {
    expect(typedCode(typed)).toBe(shown)
  })

  it.each(['https://smartmock.app/s/K7QX4M2P', 'smartmock.app/s/k7qx4m2p', '/s/k7qx'])('leaves a link alone: %s', (link) => {
    expect(typedCode(link)).toBe(link)
  })
})

describe('reading a share code', () => {
  it.each([
    'K7QX4M2P',
    'k7qx-4m2p',
    ' K7QX 4M2P ',
    'https://smartmock.app/s/K7QX4M2P',
    'https://smartmock.app/s/k7qx-4m2p/',
    'https://smartmock.app/s/K7QX4M2P?fbclid=abc123#top',
    'smartmock.app/s/K7QX4M2P#x',
  ])('finds it in "%s"', (typed) => {
    expect(readCode(typed)).toBe('K7QX4M2P')
  })

  it.each([
    '',
    'K7QX4M2',
    'K7QX4M2PP',
    // 0, O, 1 and I are never in a code.
    'K7QX4M20',
    'K7QX4M2O',
    'K7QX4M21',
    'K7QX4M2I',
    'K7QX_4M2P',
    'https://smartmock.app/K7QX4M2P',
    'https://smartmock.app/s/',
    'https://smartmock.app/s/K7QX4M2P/extra',
    'https://smartmock.app/s/?code=K7QX4M2P',
  ])('finds none in "%s"', (typed) => {
    expect(readCode(typed)).toBeNull()
  })

  it('is shown with a dash after the 4th character', () => {
    expect(formatCode('K7QX4M2P')).toBe('K7QX-4M2P')
  })
})
