/* Reads photos or scanned pages, one after another, into text for the box. */
import { cutForBox, type BoxText } from '../readDocument'
import { startOcr, type Ocr } from './ocr'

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

/** Each page is drawn only when its turn comes, so ten big photos aren't all held at once. */
export async function readPages(
  pages: (() => Promise<HTMLCanvasElement>)[],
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

      let page: HTMLCanvasElement
      try {
        page = await unlessStopped(pages[index](), signal)
      } catch {
        signal.throwIfAborted()
        throw new ReadFailure('page', index)
      }
      try {
        texts.push((await unlessStopped(ocr.read(page, progress), signal)).trim())
      } catch {
        signal.throwIfAborted()
        throw new ReadFailure('noWords')
      }
      // Gives the picture's memory back at once.
      page.width = 0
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
