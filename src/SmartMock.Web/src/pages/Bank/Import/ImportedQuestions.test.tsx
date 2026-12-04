import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../../../api/questions'
import { fakeApi, renderApp } from '../../../test/app'
import { aBank, aQuestion } from '../../../test/banks'

const imported = (id: number, more: Partial<Question> = {}) =>
  aQuestion(id, 1, { status: 'draft', origin: 'imported', sourceKind: 'file', sourceLabel: 'health.docx', ...more })

const unanswered = imported(10, {
  format: 'trueFalse',
  prompt: 'Plant cells have a cell wall.',
  answer: '',
  wrongOptions: [],
  importFlags: ['noAnswer', 'mentionsPicture'],
  sourceKind: 'text',
  sourceLabel: 'Typed or pasted text',
  sourceExcerpt: '1. Plant cells have a cell wall.\nsecond line',
})

const choices = imported(11, {
  prompt: 'Which organelle is the powerhouse of the cell?',
  answer: 'Mitochondrion',
  wrongOptions: ['Ribosome', 'Golgi body', 'Lysosome'],
  droppedOptions: ['Chloroplast'],
  importFlags: ['extraWrongOptions'],
})

async function open(questions: Question[]) {
  const api = fakeApi({ signedIn: true, banks: [aBank(1, 'Biology')], questions })
  const app = renderApp('/banks/1')
  await screen.findByText(questions[0].prompt)
  return { api, ...app }
}

const card = (prompt: string) => screen.getByText(prompt).closest('li')!
const editor = () => screen.getByRole('form', { name: /Edit question/ })

describe('imported questions on the bank page', () => {
  it('says where each came from and what to check', async () => {
    await open([unanswered, choices, imported(12, { prompt: 'From a copied bank?', sourceKind: null, sourceLabel: null })])

    const first = card(unanswered.prompt)
    expect(first).toHaveTextContent('Imported · Typed or pasted text')
    expect(first).toHaveTextContent('Add the answer')
    expect(first).toHaveTextContent('Mentions a picture')
    expect(first).toHaveTextContent('No answer yet')
    expect(card(choices.prompt)).toHaveTextContent('Imported · health.docx')
    expect(card(choices.prompt)).toHaveTextContent('Had 4 wrong options, kept 3')
    expect(within(card('From a copied bank?')).getByText('Imported')).toBeInTheDocument()
  })

  it('won’t mark a question without an answer Ready', async () => {
    await open([unanswered, choices])

    const mark = within(card(unanswered.prompt)).getByRole('button', { name: 'Mark ready' })
    expect(mark).toBeDisabled()
    expect(mark).toHaveAccessibleDescription('Add the answer first')
    expect(within(card(choices.prompt)).getByRole('button', { name: 'Mark ready' })).toBeEnabled()
  })

  it('says how many still need an answer after marking all', async () => {
    const { user } = await open([unanswered, choices])

    await user.click(screen.getByRole('button', { name: 'Mark all drafts ready' }))

    expect(await screen.findByText('1 draft marked Ready. 1 still needs an answer.')).toBeInTheDocument()
  })

  it('lists what to check in the editor, with nothing picked for a missing true or false', async () => {
    const { user } = await open([unanswered])

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(within(editor()).getByRole('heading')).toHaveTextContent('Edit question · imported, every field is editable')
    expect(editor()).toHaveTextContent('No answer was found. Add the correct answer.')
    expect(editor()).toHaveTextContent('The question mentions a picture')
    expect(editor()).toHaveTextContent('Saving the question clears these.')
    expect(editor()).toHaveTextContent('1. Plant cells have a cell wall.')
    for (const name of ['True', 'False']) {
      expect(within(editor()).getByRole('tab', { name })).toHaveAttribute('aria-selected', 'false')
    }
    await user.click(within(editor()).getByRole('button', { name: 'Save question' }))
    expect(within(editor()).getByRole('alert')).toHaveTextContent('Pick True or False.')

    await user.click(within(editor()).getByRole('tab', { name: 'True' }))
    await user.click(within(editor()).getByRole('button', { name: 'Save question' }))

    expect(await screen.findByText('Question saved')).toBeInTheDocument()
    expect(card(unanswered.prompt)).not.toHaveTextContent('Mentions a picture')
    expect(within(card(unanswered.prompt)).getByRole('button', { name: 'Mark ready' })).toBeEnabled()
  })

  it('counts the choices a paper had', async () => {
    const missing = imported(13, {
      prompt: 'Which one has no answer?',
      answer: '',
      droppedOptions: ['Chloroplast'],
      importFlags: ['noAnswer'],
    })
    const { user } = await open([choices, missing])

    await user.click(within(card(choices.prompt)).getByRole('button', { name: 'Edit' }))
    expect(editor()).toHaveTextContent('Had 5 choices. Kept 3 wrong options; the others were Chloroplast.')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    await user.click(within(card(missing.prompt)).getByRole('button', { name: 'Edit' }))
    expect(editor()).toHaveTextContent(
      'No answer was found. The choices were José Rizal · Andres Bonifacio · Apolinario Mabini · Chloroplast.',
    )
  })
})
