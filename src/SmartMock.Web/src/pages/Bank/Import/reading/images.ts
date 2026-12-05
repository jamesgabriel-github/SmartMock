/* A photo made ready for the reader, in the browser (docs/07 section 4): sized for its print, turned the way the
   user turned it, and grey. */

/** For the first reading, a photo is shrunk to this many pixels on its long edge, and a scanned page is drawn
    at it. */
export const LONG_EDGE = 2000

/** The biggest a page is drawn for a second reading. */
export const MAX_EDGE = 3500

/** The reader misreads print whose capitals and digits are lower than this, in pixels, such as "4." as "ts,".
    A second reading aims for the other. Measured on a printed test paper. */
const SMALL_LETTERS = 30
const GOOD_LETTERS = 32

/** The size with this long edge, bigger or smaller than before. */
export function resized(width: number, height: number, longEdge: number) {
  const scale = longEdge / Math.max(width, height)
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** The size that fits the long edge. A smaller picture is left as it is. */
export function shrunk(width: number, height: number, longEdge = LONG_EDGE) {
  return resized(width, height, Math.min(longEdge, Math.max(width, height)))
}

/** The long edge to draw a page at for a second reading, after the first found letters this high on it. Null
    when the first reading will do. */
export function biggerEdge(width: number, height: number, letterHeight: number | null) {
  if (letterHeight === null || letterHeight >= SMALL_LETTERS) return null
  const edge = Math.max(width, height)
  const bigger = Math.min(MAX_EDGE, Math.round((edge * GOOD_LETTERS) / letterHeight))
  return bigger > edge ? bigger : null
}

/** Turns each pixel's red, green and blue into one grey, in place. */
export function toGrey(pixels: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2])
    pixels[i] = pixels[i + 1] = pixels[i + 2] = grey
  }
}

/** Fails when the browser can't open the picture. `turn` is in degrees, a multiple of 90. Without a long edge
    the photo is only ever shrunk; with one it's drawn at that size, from the original. */
export async function photoCanvas(file: Blob, turn: number, longEdge?: number): Promise<HTMLCanvasElement> {
  // As the camera says it was held.
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const { width, height } = longEdge ? resized(photo.width, photo.height, longEdge) : shrunk(photo.width, photo.height)
    const sideways = turn % 180 !== 0
    const canvas = document.createElement('canvas')
    canvas.width = sideways ? height : width
    canvas.height = sideways ? width : height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas to draw on')

    // Smoothly, as an enlarged letter's edges matter to the reader.
    context.imageSmoothingQuality = 'high'
    // White first, so the dark print of a see-through picture doesn't end up on black.
    context.fillStyle = 'white'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.translate(canvas.width / 2, canvas.height / 2)
    context.rotate((turn * Math.PI) / 180)
    context.drawImage(photo, -width / 2, -height / 2, width, height)

    const drawn = context.getImageData(0, 0, canvas.width, canvas.height)
    toGrey(drawn.data)
    context.putImageData(drawn, 0, 0)
    return canvas
  } finally {
    photo.close()
  }
}
