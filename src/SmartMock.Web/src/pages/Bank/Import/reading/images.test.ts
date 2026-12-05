import { describe, expect, it } from 'vitest'
import { biggerEdge, resized, shrunk, toGrey } from './images'

describe('making a photo ready', () => {
  it.each([
    [4000, 3000, 2000, 1500],
    [3000, 4000, 1500, 2000],
    // Never made bigger.
    [800, 600, 800, 600],
    [10000, 1, 2000, 1],
  ])('fits %i × %i into the long edge', (width, height, shrunkWidth, shrunkHeight) => {
    expect(shrunk(width, height)).toEqual({ width: shrunkWidth, height: shrunkHeight })
  })

  it('draws a picture at any long edge, bigger too', () => {
    expect(resized(768, 1024, 3072)).toEqual({ width: 2304, height: 3072 })
    expect(resized(4000, 3000, 3500)).toEqual({ width: 3500, height: 2625 })
  })

  it.each([
    // Small print is drawn to make its letters 32 pixels high.
    [768, 1024, 10, 3277],
    [1500, 2000, 20, 3200],
    // Never past the limit.
    [1500, 2000, 12, 3500],
  ])('reads %i × %i again when its letters are %i high', (width, height, letters, edge) => {
    expect(biggerEdge(width, height, letters)).toBe(edge)
  })

  it.each([
    ['its letters are big enough', 768, 1024, 30],
    ['their height can’t be told', 768, 1024, null],
    ['it’s as big as it gets', 2625, 3500, 12],
  ])('reads a page once when %s', (_, width, height, letters) => {
    expect(biggerEdge(width, height, letters)).toBeNull()
  })

  it('turns every pixel grey, and leaves how see-through it is', () => {
    const pixels = new Uint8ClampedArray([255, 0, 0, 255, 255, 255, 255, 128])

    toGrey(pixels)

    expect([...pixels]).toEqual([76, 76, 76, 255, 255, 255, 255, 128])
  })
})
