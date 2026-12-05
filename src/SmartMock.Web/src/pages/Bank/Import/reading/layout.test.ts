import type { Block, Line } from 'tesseract.js'
import { describe, expect, it } from 'vitest'
import { lineText, pageText } from './layout'

/** A line 30 high, from its words and the gap before each. */
function line(...parts: (string | number)[]) {
  let x = 0
  const words = []
  for (const part of parts) {
    if (typeof part === 'number') x += part
    else {
      words.push({ text: part, bbox: { x0: x, x1: x + 20, y0: 0, y1: 30 } })
      x += 20
    }
  }
  return { words, rowAttributes: { rowHeight: 30 }, bbox: { x0: 0, x1: x, y0: 0, y1: 40 } } as unknown as Line
}

describe('laying out the words the reader found', () => {
  it('keeps one space between words, and two across a wide gap', () => {
    expect(lineText(line('a.', 11, 'Maynila', 27, 'b.', 11, 'Malolos', 17, 'c.', 11, 'Kawit'))).toBe(
      'a. Maynila  b. Malolos  c. Kawit',
    )
    expect(lineText(line('Which', 9, 'is', 15, 'it?'))).toBe('Which is it?')
  })

  it.each(['1.', '12)', 'a.', '(b)', '*c.'])('keeps %s with its text, however far off', (marker) => {
    expect(lineText(line(marker, 60, 'Nucleus'))).toBe(`${marker} Nucleus`)
  })

  it('puts back the space the reader lost between a choice’s letter and its number', () => {
    expect(lineText(line('a.9', 30, 'b.15', 30, 'c)17', 30, '*d.21'))).toBe('a. 9  b. 15  c) 17  *d. 21')
    // Not in the middle of a sentence, and not before a word.
    expect(lineText(line('See', 9, 'b.2', 30, 'e.g.'))).toBe('See b.2  e.g.')
  })

  it('goes by the line’s box when the reader gives no row height', () => {
    const bare = { ...line('1', 18, '2', 22, '3'), rowAttributes: undefined } as unknown as Line

    expect(lineText(bare)).toBe('1 2  3')
  })

  it('puts a blank line between paragraphs', () => {
    const blocks = [{ paragraphs: [{ lines: [line('one'), line('two')] }] }, { paragraphs: [{ lines: [line('three')] }] }]

    expect(pageText(blocks as unknown as Block[])).toBe('one\ntwo\n\nthree')
  })
})
