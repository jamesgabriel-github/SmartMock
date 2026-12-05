import { describe, expect, it } from 'vitest'
import { shrunk, toGrey } from './images'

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

  it('turns every pixel grey, and leaves how see-through it is', () => {
    const pixels = new Uint8ClampedArray([255, 0, 0, 255, 255, 255, 255, 128])

    toGrey(pixels)

    expect([...pixels]).toEqual([76, 76, 76, 255, 255, 255, 255, 128])
  })
})
