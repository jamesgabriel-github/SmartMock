import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach, vi } from 'vitest'
import { DESKTOP, installMatchMedia, setReducedMotion, setScreenWidth } from './screen'

// Stand-ins for what jsdom lacks.
installMatchMedia()

// No drawing: the confetti finds no context and leaves its canvas empty.
HTMLCanvasElement.prototype.getContext = () => null

// Addresses for chosen photos.
URL.createObjectURL = () => 'blob:picture'
URL.revokeObjectURL = () => {}

window.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
}

HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '')
}

HTMLDialogElement.prototype.close = function () {
  if (!this.hasAttribute('open')) return
  this.removeAttribute('open')
  // As in a browser, the close event comes a moment later.
  queueMicrotask(() => this.dispatchEvent(new Event('close')))
}

beforeEach(() => {
  setScreenWidth(DESKTOP)
  setReducedMotion(false)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  localStorage.clear()
})
