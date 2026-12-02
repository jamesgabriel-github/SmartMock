import { describe, expect, it } from 'vitest'
import { translate, type Translate } from '../../../i18n/t'
import { fileProblem, textProblem, urlProblem, type Problem } from './checkSource'

const t: Translate = (key, vars) => translate('en', key, vars)
const words = (problem: Problem | null) => (problem && 'words' in problem ? problem.words(t) : problem)

const fileOf = (name: string, size = 10) => {
  const file = new File(['x'], name)
  Object.defineProperty(file, 'size', { value: size })
  return file
}

describe('the checks before sending', () => {
  it.each(['', '   ', 'one two three four five six seven eight nine'])('wants ten words, not "%s"', (text) => {
    expect(textProblem(text)).toEqual({ code: 'text_too_short' })
  })

  it('takes ten words, however they are spaced', () => {
    expect(textProblem(' one two\nthree  four five six seven eight nine\tten ')).toBeNull()
  })

  it.each([
    ['', 'url_invalid'],
    ['en.wikipedia.org', 'url_invalid'],
    ['ftp://example.com', 'url_scheme'],
    ['javascript:alert(1)', 'url_scheme'],
  ])('turns down the address "%s"', (typed, code) => {
    expect(urlProblem(typed)).toEqual({ code })
  })

  it.each(['http://example.com', ' https://en.wikipedia.org/wiki/Database '])('takes the address "%s"', (typed) => {
    expect(urlProblem(typed)).toBeNull()
  })

  it('wants a file', () => {
    expect(fileProblem(null)).toEqual({ code: 'file_missing' })
  })

  it.each(['notes.txt', 'notes.md', 'Reviewer.PDF', 'reviewer.final.docx'])('takes %s', (name) => {
    expect(fileProblem(fileOf(name))).toBeNull()
  })

  it('names the type it does not read', () => {
    expect(words(fileProblem(fileOf('notes.RTF')))).toBe(
      'SmartMock reads .txt, .md, .pdf, .docx files. .rtf isn’t one of them.',
    )
    expect(words(fileProblem(fileOf('notes')))).toBe(
      'SmartMock reads .txt, .md, .pdf, .docx files. This file isn’t one of them.',
    )
  })

  it('takes 10 MB and not a byte more', () => {
    const limit = 10 * 1024 * 1024
    expect(fileProblem(fileOf('notes.pdf', limit))).toBeNull()
    expect(words(fileProblem(fileOf('notes.pdf', limit + 1)))).toBe('That file is 10.1 MB. The limit is 10 MB.')
    expect(words(fileProblem(fileOf('notes.pdf', 25 * 1024 * 1024)))).toBe('That file is 25.0 MB. The limit is 10 MB.')
  })
})
