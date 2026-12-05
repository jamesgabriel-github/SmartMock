/* Tesseract, run in the browser (docs/07 section 4), so a photo or a scanned page never leaves the device.
   Its worker, its engine and the language data are our own, under public/ocr/, never a CDN. */
import type { Worker } from 'tesseract.js'
import { letterHeight, pageText } from './layout'

const files = `${import.meta.env.BASE_URL}ocr/`

/** The text on a page, and how high its print is in pixels, or null when that can't be told. */
export type Reading = { text: string; letterHeight: number | null }

export type Ocr = {
  /** Reads a page. `onProgress` hears how far through it is, from 0 to 1. */
  read: (page: HTMLCanvasElement, onProgress: (share: number) => void) => Promise<Reading>
  /** Stops the reader, in the middle of a page too. */
  close: () => void
}

/** Downloads the reader the first time, a few megabytes that the browser then keeps. */
export async function startOcr(): Promise<Ocr> {
  // Loaded only now, so it isn't part of the app's first download.
  const { default: tesseract } = await import('tesseract.js')
  let report: (share: number) => void = () => {}

  const worker = await new Promise<Worker>((resolve, reject) => {
    tesseract
      .createWorker(['eng', 'tgl'], tesseract.OEM.LSTM_ONLY, {
        workerPath: `${files}tesseract/worker.min.js`,
        corePath: `${files}tesseract/core`,
        langPath: `${files}lang`,
        workerBlobURL: false,
        // Where the browser keeps the language data. Change the name when a file in public/ocr/lang changes.
        cachePath: 'smartmock-ocr-1',
        logger: (message) => {
          if (message.status === 'recognizing text') report(message.progress)
        },
        // Without this the library throws where nothing can catch it, and a failed download never settles.
        errorHandler: reject,
      })
      .then(resolve, reject)
  })

  // Finds the columns and blocks of a page by itself.
  await worker.setParameters({ tessedit_pageseg_mode: tesseract.PSM.AUTO })

  return {
    async read(page, onProgress) {
      report = onProgress
      // With where each word is, to keep the wide gaps.
      const { data } = await worker.recognize(page, {}, { text: true, blocks: true })
      if (!data.blocks) return { text: data.text, letterHeight: null }
      return { text: pageText(data.blocks), letterHeight: letterHeight(data.blocks) }
    },
    close: () => void worker.terminate(),
  }
}
