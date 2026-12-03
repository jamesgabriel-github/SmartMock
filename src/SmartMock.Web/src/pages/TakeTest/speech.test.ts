import { describe, expect, it } from 'vitest'
import type { TestItem } from '../../api/attempts'
import { installSpeech } from '../../test/speech'
import { readAloud, spokenQuestion } from './speech'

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

describe('what is said for a question', () => {
  it('is the question alone for identification, with a blank said as a word', () => {
    expect(spokenQuestion(item({ prompt: '_____ wrote Noli Me Tangere in _____.' }))).toEqual([
      'blank  wrote Noli Me Tangere in  blank .',
    ])
  })

  it('adds the options as A to D for multiple choice', () => {
    expect(
      spokenQuestion(item({ runAs: 'multipleChoice', choices: ['Rizal', 'Aguinaldo', 'Bonifacio', 'Mabini'] })),
    ).toEqual(['Who wrote Noli Me Tangere?', 'A: Rizal', 'B: Aguinaldo', 'C: Bonifacio', 'D: Mabini'])
  })

  it.each([
    ['en', 'True or false?', 'Give 3 answers.'],
    [null, 'True or false?', 'Give 3 answers.'],
    ['fil', 'Tama o mali?', 'Magbigay ng 3 sagot.'],
  ] as const)('asks in the question’s language (%s)', (language, trueOrFalse, give) => {
    expect(spokenQuestion(item({ runAs: 'trueFalse', language })).at(-1)).toBe(trueOrFalse)
    expect(spokenQuestion(item({ runAs: 'enumeration', itemCount: 3, language })).at(-1)).toBe(give)
  })

  it('says a Filipino blank as patlang', () => {
    expect(spokenQuestion(item({ prompt: 'Si _____ ang bayani.', language: 'fil' }))).toEqual(['Si  patlang  ang bayani.'])
  })
})

describe('reading aloud', () => {
  const voices = [{ lang: 'en-US' }, { lang: 'tl-PH' }]

  it('uses an English voice for an English question, left to the browser', () => {
    const speech = installSpeech({ voices })

    readAloud(item({}))

    expect(speech.said()).toEqual([{ text: 'Who wrote Noli Me Tangere?', lang: 'en-PH', voice: null }])
  })

  it('picks the device’s Filipino voice for a Filipino question', () => {
    const speech = installSpeech({ voices })

    readAloud(item({ language: 'fil' }))

    expect(speech.said()).toEqual([{ text: 'Who wrote Noli Me Tangere?', lang: 'fil-PH', voice: voices[1] }])
  })

  it('takes the place of what was being read', () => {
    const speech = installSpeech()

    readAloud(item({}))
    readAloud(item({ prompt: 'Another?' }))

    expect(speech.reading()).toEqual(['Another?'])
  })

  it('does nothing in a browser that cannot', () => {
    expect(() => readAloud(item({}))).not.toThrow()
  })
})
