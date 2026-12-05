/* A photo made ready for the reader, in the browser (docs/07 section 4): no bigger than it needs to be, turned
   the way the user turned it, and grey. */

/** A photo is shrunk to this many pixels on its long edge, and a scanned page is drawn at it. */
export const LONG_EDGE = 2000

/** The size that fits the long edge. A smaller picture is left as it is. */
export function shrunk(width: number, height: number, longEdge = LONG_EDGE) {
  const scale = Math.min(1, longEdge / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Turns each pixel's red, green and blue into one grey, in place. */
export function toGrey(pixels: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4) {
    const grey = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2])
    pixels[i] = pixels[i + 1] = pixels[i + 2] = grey
  }
}

/** Fails when the browser can't open the picture. `turn` is in degrees, a multiple of 90. */
export async function photoCanvas(file: Blob, turn: number): Promise<HTMLCanvasElement> {
  // As the camera says it was held.
  const photo = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const { width, height } = shrunk(photo.width, photo.height)
    const sideways = turn % 180 !== 0
    const canvas = document.createElement('canvas')
    canvas.width = sideways ? height : width
    canvas.height = sideways ? width : height
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No canvas to draw on')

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
