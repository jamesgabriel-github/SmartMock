import { describe, expect, it } from 'vitest'
import { cutForBox, isPlainFile, readPlainFile } from './readDocument'

const file = (content: string | Uint8Array<ArrayBuffer>) => new File([content], 'quiz.txt')
const bytes = (...values: number[]) => new Uint8Array(values)

describe('a text file for the box', () => {
  it('is one the browser reads when it ends in .txt or .md', () => {
    expect(['a.txt', 'a.MD'].every(isPlainFile)).toBe(true)
    expect(['a.pdf', 'a.docx', 'txt'].some(isPlainFile)).toBe(false)
  })

  it('keeps its text, with one kind of line ending', async () => {
    const lineSeparator = String.fromCharCode(0x2028)

    expect(await readPlainFile(file(`1. One?\r\n# a title\r2. Two?${lineSeparator}a. yes`))).toEqual({
      text: '1. One?\n# a title\n2. Two?\na. yes',
      truncated: false,
    })
  })

  it.each([
    ['UTF-8 with a mark', bytes(0xef, 0xbb, 0xbf, 0x63, 0x61, 0x66, 0xc3, 0xa9)],
    ['UTF-16', bytes(0xff, 0xfe, 0x63, 0, 0x61, 0, 0x66, 0, 0xe9, 0)],
    ['UTF-16, big end first', bytes(0xfe, 0xff, 0, 0x63, 0, 0x61, 0, 0x66, 0, 0xe9)],
    ['Windows-1252', bytes(0x63, 0x61, 0x66, 0xe9)],
  ])('is read in %s', async (_, content) => {
    expect(await readPlainFile(file(content))).toEqual({ text: 'café', truncated: false })
  })

  it.each([
    ['a PDF', '%PDF-1.7 and so on'],
    ['a zip', 'PK\u0003\u0004 and so on'],
    ['bytes with zeros', 'a\u0000b'],
    ['control bytes', 'abc\u0001\u0002\u0003'],
  ])('is turned down when it’s really %s', async (_, content) => {
    expect(await readPlainFile(file(content))).toEqual({ code: 'file_type' })
  })

  it.each(['', '  \n 12. 34 \n'])('with no words says there’s no text', async (content) => {
    expect(await readPlainFile(file(content))).toEqual({ code: 'no_text_found' })
  })

  it('is cut at the end of a line when it’s too long', () => {
    expect(cutForBox('one two\nthree four\nfive', 20)).toEqual({ text: 'one two\nthree four', truncated: true })
    expect(cutForBox('short', 20)).toEqual({ text: 'short', truncated: false })
  })

  it('cuts one enormous line at a word, and never inside a character', () => {
    expect(cutForBox('one two three four five', 20)).toEqual({ text: 'one two three four', truncated: true })
    expect(cutForBox('abcd😀efgh', 5)).toEqual({ text: 'abcd', truncated: true })
  })
})
