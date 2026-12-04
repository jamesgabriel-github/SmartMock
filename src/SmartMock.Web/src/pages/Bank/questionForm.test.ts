import { describe, expect, it } from 'vitest'
import { aQuestion } from '../../test/banks'
import { draftFrom, explanationNeedsChecking, problem, sameAnswer, toInput } from './questionForm'

describe('comparing a wrong option with the answer', () => {
  it.each([
    ['José Rizal', 'jose rizal'],
    ['  Jose \t Rizal ', 'Jose Rizal'],
  ])('treats "%s" and "%s" as the same', (first, second) => {
    expect(sameAnswer(first, second)).toBe(true)
  })

  it.each([
    ['5', '-5'],
    ['1.5', '15'],
    ['C', 'C++'],
    ['C++', 'C#'],
    ['database', 'data base'],
  ])('keeps "%s" and "%s" apart', (first, second) => {
    expect(sameAnswer(first, second)).toBe(false)
  })
})

describe('the question editor’s fields', () => {
  it('start with three wrong options and three items', () => {
    const draft = draftFrom()

    expect(draft.wrongOptions).toEqual(['', '', ''])
    expect(draft.items).toEqual(['', '', ''])
    expect(draft.truth).toBe('')
  })

  it('pick neither True nor False for an imported draft with no answer', () => {
    const draft = draftFrom(aQuestion(1, 1, { format: 'trueFalse', answer: '', origin: 'imported' }))

    expect(draft.truth).toBe('')
    expect(problem(toInput(draft))).toBe('true_false_required')
    expect(draftFrom(aQuestion(1, 1, { format: 'trueFalse', answer: 'False' })).truth).toBe('False')
  })

  it('open a saved question as it was, and save it back unchanged', () => {
    const question = aQuestion(1, 1, { wrongOptions: ['A'], acceptedAnswers: ['Miong', 'Aguinaldo'] })

    const input = toInput(draftFrom(question))

    expect(input).toMatchObject({ answer: question.answer, wrongOptions: ['A'], acceptedAnswers: ['Miong', 'Aguinaldo'] })
    expect(problem(input)).toBeNull()
  })

  it.each([
    ['Miong, Aguinaldo', ['Miong', 'Aguinaldo']],
    ['Miong,Aguinaldo,, ', ['Miong', 'Aguinaldo']],
    ['20,000,000', ['20,000,000']],
    ['20,000,000, 20 million', ['20,000,000', '20 million']],
    ['1,200.5,P1,500', ['1,200.5', 'P1,500']],
    ['5, 200', ['5', '200']],
    ['1995,1996', ['1995', '1996']],
    ['Apollo 11,Apollo 12', ['Apollo 11', 'Apollo 12']],
  ])('split "%s" into the other answers', (alternates, expected) => {
    expect(toInput({ ...draftFrom(), alternates }).acceptedAnswers).toEqual(expected)
  })

  it('keep a number with commas whole when a saved question is saved again', () => {
    const question = aQuestion(1, 1, { answer: '20 million', acceptedAnswers: ['20,000,000', '200', '000'] })

    expect(toInput(draftFrom(question)).acceptedAnswers).toEqual(['20,000,000', '200', '000'])
  })

  it('send only what the format uses', () => {
    const input = toInput({ ...draftFrom(), format: 'trueFalse', prompt: ' Q ', answer: 'typed earlier', truth: 'True' })

    expect(input).toEqual({
      format: 'trueFalse',
      prompt: 'Q',
      answer: 'True',
      items: [],
      wrongOptions: [],
      acceptedAnswers: [],
      explanation: '',
    })
  })
})

describe('the explanation warning', () => {
  const question = aQuestion(1, 1, { format: 'enumeration', answer: 'One; Two', items: ['One', 'Two'], wrongOptions: [], explanation: 'Why' })

  it('stays quiet when nothing changed, and for a new question', () => {
    expect(explanationNeedsChecking(question, toInput(draftFrom(question)))).toBe(false)
    expect(explanationNeedsChecking(undefined, toInput(draftFrom(question)))).toBe(false)
  })

  it('speaks up when the items change', () => {
    expect(explanationNeedsChecking(question, toInput({ ...draftFrom(question), items: ['One', 'Three'] }))).toBe(true)
  })

  it('stays quiet once the explanation is edited or emptied', () => {
    const changed = { ...draftFrom(question), items: ['One', 'Three'] }

    expect(explanationNeedsChecking(question, toInput({ ...changed, explanation: 'Why not' }))).toBe(false)
    expect(explanationNeedsChecking(question, toInput({ ...changed, explanation: '' }))).toBe(false)
  })
})
