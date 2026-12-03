import { describe, expect, it } from 'vitest'
import type { TestItem } from '../../api/attempts'
import { draftFor } from './answers'
import { answerFromSpeech } from './spokenAnswer'
import { wordsHeard } from './useListening'

const item = (more: Partial<TestItem>): TestItem => ({
  position: 1,
  runAs: 'identification',
  prompt: 'Who wrote Noli Me Tangere?',
  choices: null,
  itemCount: null,
  language: 'en',
  check: null,
  ...more,
})

const choosing = (...choices: string[]) => item({ runAs: 'multipleChoice', choices })
const heroes = choosing('José Rizal', 'Emilio Aguinaldo', 'Andres Bonifacio', 'Apolinario Mabini')

const use = (asked: TestItem, ...segments: string[]) => answerFromSpeech(asked, draftFor(asked), segments)

describe('a spoken multiple-choice answer', () => {
  it.each([
    ['B', 1],
    ['b.', 1],
    ['Letter C', 2],
    ['letter d?', 3],
    ['Jose Rizal.', 0],
    ['emilio  aguinaldo', 1],
    ['Andres Bonifacio!', 2],
  ])('picks an option from “%s”', (said, choice) => {
    expect(use(heroes, said)?.choice).toBe(choice)
  })

  it.each(['Rizal', 'E', 'letter E', 'I think it is B', ''])('picks nothing from “%s”', (said) => {
    expect(use(heroes, said)).toBeNull()
  })

  it('takes an option’s own words before a bare letter', () => {
    const bloodTypes = choosing('O', 'A', 'AB', 'B')

    expect(use(bloodTypes, 'B')?.choice).toBe(3)
    expect(use(bloodTypes, 'letter B')?.choice).toBe(1)
  })

  it('leaves out the punctuation a recognizer adds or drops, but not a minus sign or a decimal point', () => {
    expect(use(choosing('1000', '2,000', '3.5', '35'), '1,000')?.choice).toBe(0)
    expect(use(choosing('1000', '2,000', '3.5', '35'), '2000')?.choice).toBe(1)
    expect(use(choosing('1000', '2,000', '3.5', '35'), '3.5')?.choice).toBe(2)
    expect(use(choosing('-5', '5', '10', '15'), '5')?.choice).toBe(1)
    expect(use(choosing('-5', '5', '10', '15'), '-5')?.choice).toBe(0)
    expect(use(choosing('x-ray', 'gamma ray', 'sound', 'light'), 'X ray')?.choice).toBe(0)
  })

  it('picks nothing when two options sound the same', () => {
    expect(use(choosing('Its', 'It’s', 'x', 'y'), 'it s')).toBeNull()
  })
})

describe('a spoken true or false', () => {
  const claim = item({ runAs: 'trueFalse' })

  it.each([
    ['True.', 'True'],
    ['that is true', 'True'],
    ['Tama', 'True'],
    ['totoo', 'True'],
    ['False', 'False'],
    ['mali po', 'False'],
  ])('takes “%s” as %s', (said, text) => {
    expect(use(claim, said)?.text).toBe(text)
  })

  it.each(['yes', 'true or false', 'not true', 'hindi totoo', 'untrue'])('takes nothing from “%s”', (said) => {
    expect(use(claim, said)).toBeNull()
  })
})

describe('a spoken identification answer', () => {
  it('is the words as heard, pauses and all', () => {
    expect(use(item({}), 'Jose', 'Rizal.')?.text).toBe('Jose Rizal.')
  })
})

describe('a spoken list', () => {
  const three = item({ runAs: 'enumeration', itemCount: 3 })
  const fill = (boxes: string[], ...segments: string[]) =>
    answerFromSpeech(three, { ...draftFor(three), items: boxes }, segments)?.items
  const empty = ['', '', '']

  it.each([
    [['executive, legislative, and judicial.']],
    [['executive; legislative and judicial']],
    [['executive', 'legislative.', 'and judicial']],
  ])('splits at commas, semicolons, “and” and pauses: %j', (segments) => {
    expect(fill(empty, ...segments)).toEqual(['executive', 'legislative', 'judicial'])
  })

  it('keeps words that only hold “and”, and numbers with commas', () => {
    expect(fill(empty, 'Andes and Holland, 20,000')).toEqual(['Andes', 'Holland', '20,000'])
  })

  it('splits at “at” only for a Filipino question', () => {
    expect(fill(empty, 'Luzon, Visayas at Mindanao')).toEqual(['Luzon', 'Visayas at Mindanao', ''])
    const filipino = item({ runAs: 'enumeration', itemCount: 3, language: 'fil' })
    expect(use(filipino, 'Luzon, Visayas at Mindanao')?.items).toEqual(['Luzon', 'Visayas', 'Mindanao'])
  })

  it('fills the empty boxes first', () => {
    expect(fill(['executive', '', ''], 'judicial')).toEqual(['executive', 'judicial', ''])
    expect(fill(['', 'legislative', ''], 'executive and judicial')).toEqual(['executive', 'legislative', 'judicial'])
  })

  it('starts again from box 1 when the list doesn’t fit the empty ones', () => {
    expect(fill(['a', 'b', ''], 'x and y')).toEqual(['x', 'y', ''])
    expect(fill(['a', 'b', 'c'], 'x')).toEqual(['x', 'b', 'c'])
    expect(fill(empty, 'a, b, c, d')).toEqual(['a', 'b', 'c'])
  })
})

describe('the browser’s results', () => {
  const results = (...texts: [string, boolean][]) =>
    texts.map(([transcript, isFinal]) => ({ isFinal, 0: { transcript } }))

  it('keeps each stretch of speech apart, with what is still being recognized', () => {
    expect(wordsHeard(results(['executive', true], [' legislative', true], [' judi', false]))).toEqual({
      segments: ['executive', 'legislative'],
      partial: 'judi',
    })
  })

  it('takes a stretch sent over again, longer, in place of the one before', () => {
    expect(wordsHeard(results(['emilio', true], ['Emilio', true], ['emilio aguinaldo', true])).segments).toEqual([
      'emilio aguinaldo',
    ])
    expect(wordsHeard(results(['red', true], ['reddish', true])).segments).toEqual(['red', 'reddish'])
  })
})
