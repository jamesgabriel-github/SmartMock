/* A PDF opened in the browser with pdf.js, for the upload popup: its pages drawn, and whether any of them has
   text. Everything it loads is our own, under public/ocr/pdf/ (scripts/copy-ocr.mjs). */

const files = `${import.meta.env.BASE_URL}ocr/pdf/`

export type Pdf = {
  pages: number
  /** False for a scan: no page has a letter in its text. */
  hasText: () => Promise<boolean>
  /** Draws a page, the first being 1, with this many pixels on its long edge. */
  draw: (page: number, longEdge: number) => Promise<HTMLCanvasElement>
  close: () => void
}

/** Fails for a file pdf.js can't open, such as a broken one or one with a password. */
export async function openPdf(file: Blob): Promise<Pdf> {
  // Loaded only now, so it isn't part of the app's first download.
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  // The version, so a browser never pairs a new library with a worker it kept from an old one.
  pdfjs.GlobalWorkerOptions.workerSrc = `${files}pdf.worker.min.mjs?v=${pdfjs.version}`

  const task = pdfjs.getDocument({
    // A copy of the file's bytes, which pdf.js hands to its worker.
    data: new Uint8Array(await file.arrayBuffer()),
    wasmUrl: `${files}wasm/`,
    standardFontDataUrl: `${files}standard_fonts/`,
  })
  const close = () => void task.destroy().catch(() => {})
  const opened = await task.promise.catch((error: unknown) => {
    close()
    throw error
  })

  return {
    pages: opened.numPages,
    async hasText() {
      for (let number = 1; number <= opened.numPages; number++) {
        const { items } = await (await opened.getPage(number)).getTextContent()
        if (items.some((item) => 'str' in item && /\p{L}/u.test(item.str))) return true
      }
      return false
    },
    async draw(number, longEdge) {
      const page = await opened.getPage(number)
      const size = page.getViewport({ scale: 1 })
      const viewport = page.getViewport({ scale: longEdge / Math.max(size.width, size.height) })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      // "print" doesn't wait for the screen to repaint, so reading goes on while the user is on another tab.
      await page.render({ canvas, viewport, intent: 'print' }).promise
      return canvas
    },
    close,
  }
}
