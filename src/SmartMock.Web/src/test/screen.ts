/* jsdom has no screen size, so matchMedia answers from here. */
import { act } from '@testing-library/react'

export const DESKTOP = 1280
export const PHONE_WIDTH = 390

let width = DESKTOP
const listeners = new Set<() => void>()

function matches(query: string) {
  const maxWidth = /max-width:\s*(\d+)px/.exec(query)
  return maxWidth ? width <= Number(maxWidth[1]) : false
}

export function installMatchMedia() {
  window.matchMedia = (query: string) =>
    ({
      media: query,
      get matches() {
        return matches(query)
      },
      addEventListener: (_: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
    }) as unknown as MediaQueryList
}

export function setScreenWidth(next: number) {
  act(() => {
    width = next
    listeners.forEach((listener) => listener())
  })
}
