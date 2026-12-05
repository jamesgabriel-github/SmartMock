/* The reader's words laid out as lines again. Tesseract writes one space for most gaps, wide or not, but the
   parser tells choices set side by side apart by a wide gap (docs/07 section 3.2), so the gaps are measured
   here, much as the server's PDF reader does. */
import type { Block, Line } from 'tesseract.js'

/** A gap wider than this share of the line's height is more than a space between words. Measured on printed
    pages: spaces are about 0.2 to 0.45 of it, and the gaps between choices 0.55 and up. */
const WIDE = 0.5

/** A number or letter that starts a question or a choice stays with its text, however far off it's set. */
const MARKER = /^\*?\(?(\d{1,3}|[a-h])[.)]$/i

/** A choice's letter that the reader glued to a number after it, such as "c.17". */
const GLUED = /^(\*?\(?[a-h][.)])(?=\d)/i

export function lineText({ words, rowAttributes, bbox }: Line) {
  const height = rowAttributes?.rowHeight || bbox.y1 - bbox.y0
  const unglued = (text: string) => text.replace(GLUED, '$1 ')
  return words.reduce((text, word, i) => {
    if (i === 0) return unglued(word.text)
    const before = words[i - 1]
    const wide = word.bbox.x0 - before.bbox.x1 > WIDE * height && !MARKER.test(before.text)
    // Only where a choice can begin: at the start of a line or after a wide gap.
    return wide ? `${text}  ${unglued(word.text)}` : `${text} ${word.text}`
  }, '')
}

/** Capitals, digits and tall letters, which are all about as high as each other. */
const TALL = /^[A-Z0-9bd]$/

/** Fewer letters than this say too little about a page's print. */
const ENOUGH = 10

/** How high the page's print is, in pixels: the middle height of its tall letters, or null with too few to
    tell. The reader measures them well even where it misreads them. */
export function letterHeight(blocks: Block[]) {
  const heights = blocks
    .flatMap((block) => block.paragraphs)
    .flatMap((paragraph) => paragraph.lines)
    .flatMap((line) => line.words)
    .flatMap((word) => word.symbols)
    .filter((symbol) => TALL.test(symbol.text))
    .map((symbol) => symbol.bbox.y1 - symbol.bbox.y0)
    .sort((a, b) => a - b)
  return heights.length < ENOUGH ? null : heights[Math.floor(heights.length / 2)]
}

/** A page's lines, with a blank line between paragraphs. */
export function pageText(blocks: Block[]) {
  return blocks
    .flatMap((block) => block.paragraphs)
    .map((paragraph) => paragraph.lines.map(lineText).join('\n'))
    .join('\n\n')
}
