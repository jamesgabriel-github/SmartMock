import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { REDUCED_MOTION, useMediaQuery } from './useMediaQuery'

const PIECES = 140
const FALL_MS = 2600

/** Confetti in the five highlighter colors, falling once for about 2.6 seconds. It's decoration only, and
    there's none under reduced motion. */
export function Confetti() {
  const still = useMediaQuery(REDUCED_MOTION)
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const element = canvas.current
    const context = element?.getContext('2d')
    if (!element || !context) return

    const width = (element.width = window.innerWidth)
    const height = (element.height = window.innerHeight)
    const styles = getComputedStyle(document.documentElement)
    const colors = [0, 1, 2, 3, 4].map((hue) => styles.getPropertyValue(`--hl-${hue}`).trim())
    // Thrown up and out from the upper middle of the screen.
    const pieces = Array.from({ length: PIECES }, (_, i) => ({
      x: width / 2 + (Math.random() - 0.5) * width * 0.3,
      y: height * 0.35,
      across: (Math.random() - 0.5) * 14,
      down: -Math.random() * 14 - 4,
      size: 5 + Math.random() * 7,
      angle: Math.random() * 6,
      spin: (Math.random() - 0.5) * 0.3,
      color: colors[i % colors.length],
    }))

    let frame = 0
    const start = performance.now()
    function step(now: number) {
      if (!context) return
      context.clearRect(0, 0, width, height)
      if (now - start >= FALL_MS) return
      for (const piece of pieces) {
        piece.down += 0.35
        piece.across *= 0.99
        piece.x += piece.across
        piece.y += piece.down
        piece.angle += piece.spin
        context.save()
        context.translate(piece.x, piece.y)
        context.rotate(piece.angle)
        context.fillStyle = piece.color
        context.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2)
        context.restore()
      }
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [still])

  if (still) return null
  // On the body: inside the page, its arriving animation would move the canvas.
  return createPortal(
    <canvas ref={canvas} data-testid="confetti" aria-hidden="true" className="pointer-events-none fixed inset-0 z-60 size-full" />,
    document.body,
  )
}
