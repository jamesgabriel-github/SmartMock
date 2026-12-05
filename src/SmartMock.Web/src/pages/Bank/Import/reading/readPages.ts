/* Reads photos or scanned pages, one after another, into text for the box. */
import { cutForBox, type BoxText } from '../readDocument'
import { biggerEdge } from './images'
import { startOcr, type Ocr } from './ocr'

/** Draws a page for the reader: as it comes the first time, then at the long edge asked for. */
export type DrawPage = (longEdge?: number) => Promise<HTMLCanvasElement>

/** How far the reading is: first the reader is made ready, then page `page` of `total` is read. */
export type Stage = { ready: false } | { ready: true; page: number; total: number; done: number }

/** Why nothing came of it: the reader didn't start, a page couldn't be drawn, or there were no words. */
export class ReadFailure extends Error {
  readonly why: 'reader' | 'page' | 'noWords'
  /** Which page couldn't be drawn, the first being 0. */
  readonly index: number

  constructor(why: ReadFailure['why'], index = 0) {
    super(why)
    this.why = why
    this.index = index
  }
}

/** A promise that's given up on when the user cancels. What it makes later is let go. */
function unlessStopped<T>(work: Promise<T>, signal: AbortSignal) {
  return new Promise<T>((resolve, reject) => {
    const stop = () => reject(signal.reason)
    if (signal.aborted) stop()
    else signal.addEventListener('abort', stop, { once: true })
    work.then(resolve, reject).finally(() => signal.removeEventListener('abort', stop))
  })
}

/** One page's text. A page with small print is drawn bigger and read again; if that goes wrong, the first
    reading stands. */
async function readPage(ocr: Ocr, draw: DrawPage, index: number, signal: AbortSignal, progress: (share: number) => void) {
  let page: HTMLCanvasElement
  try {
    page = await unlessStopped(draw(), signal)
  } catch {
    signal.throwIfAborted()
    throw new ReadFailure('page', index)
  }

  let first
  try {
    // The first reading fills half the page's share of the bar, and a second one the other half.
    first = await unlessStopped(ocr.read(page, (share) => progress(share / 2)), signal)
  } catch {
    signal.throwIfAborted()
    throw new ReadFailure('noWords')
  }
  const edge = biggerEdge(page.width, page.height, first.letterHeight)
  // Gives the picture's memory back at once.
  page.width = 0
  if (edge === null) return first.text

  try {
    const bigger = await unlessStopped(draw(edge), signal)
    const second = await unlessStopped(ocr.read(bigger, (share) => progress((1 + share) / 2)), signal)
    bigger.width = 0
    return second.text
  } catch {
    signal.throwIfAborted()
    return first.text
  }
}

/** Each page is drawn only when its turn comes, so ten big photos aren't all held at once. */
export async function readPages(
  pages: DrawPage[],
  signal: AbortSignal,
  onStage: (stage: Stage) => void,
): Promise<BoxText> {
  onStage({ ready: false })
  const starting = startOcr()
  let ocr: Ocr
  try {
    ocr = await unlessStopped(starting, signal)
  } catch {
    // Cancelled while it was still starting: stop it once it has.
    starting.then(
      (late) => late.close(),
      () => {},
    )
    signal.throwIfAborted()
    throw new ReadFailure('reader')
  }

  try {
    const total = pages.length
    const texts: string[] = []
    for (let index = 0; index < total; index++) {
      const progress = (share: number) => {
        if (!signal.aborted) onStage({ ready: true, page: index + 1, total, done: (index + share) / total })
      }
      progress(0)
      texts.push((await readPage(ocr, pages[index], index, signal, progress)).trim())
      progress(1)
    }

    // A blank line between pages (docs/07 section 4).
    const box = cutForBox(texts.filter(Boolean).join('\n\n'))
    if (!/\p{L}/u.test(box.text)) throw new ReadFailure('noWords')
    return box
  } finally {
    ocr.close()
  }
}
