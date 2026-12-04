import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Question } from '../../api/questions'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'

const history = aBank(1, 'Philippine History', { hue: 1 })

const write = () => screen.getByRole('button', { name: 'Write a question' })
const save = () => screen.getByRole('button', { name: 'Save question' })
const editor = () => screen.getByRole('form')
const warning = () => screen.queryByText(/The answer changed\. Check this explanation/)

async function open({ questions = [] as Question[], replies = {} as Parameters<typeof fakeApi>[0] } = {}) {
  const api = fakeApi({ signedIn: true, banks: [history], questions, ...replies })
  const app = renderApp('/banks/1')
  await screen.findByRole('button', { name: 'Write a question' })
  return { api, ...app }
}

describe('the bank page', () => {
  it('shows the bank, a way back and an empty list', async () => {
    const { router, user } = await open()

    expect(screen.getByRole('heading', { name: 'Philippine History' })).toBeInTheDocument()
    expect(screen.getByText('Question bank')).toBeInTheDocument()
    expect(screen.getByText('No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.')).toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', { name: 'Banks' })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await user.click(screen.getByRole('link', { name: 'All banks' }))
    expect(router.state.location.pathname).toBe('/banks')
  })

  it.each(['/banks/999', '/banks/abc', '/banks/0'])('shows not found for %s', async (path) => {
    fakeApi({ signedIn: true, banks: [history] })
    renderApp(path)

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that page.' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to Home' })).toBeInTheDocument()
  })

  it('shows a question card with its pills, answers and wrong options', async () => {
    await open({
      questions: [aQuestion(10, 1, { acceptedAnswers: ['Aguinaldo'], checkExplanation: true, explanation: 'Why' })],
    })

    const card = screen.getByRole('listitem')

    for (const text of ['Ready', 'Objective · MC or ID', 'Written by hand', 'Check this explanation']) {
      expect(within(card).getByText(text)).toBeInTheDocument()
    }
    expect(card).toHaveTextContent('AnswerEmilio Aguinaldo · also accepts Aguinaldo')
    expect(card).toHaveTextContent('Wrong optionsJosé Rizal · Andres Bonifacio · Apolinario Mabini')
  })

  it('adds an objective question', async () => {
    const { api, user } = await open()

    await user.click(write())
    expect(screen.getByRole('heading', { name: 'New question' })).toHaveFocus()
    expect(screen.getByText('Use _____ for a fill-in-the-blank.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Question'), 'Capital of the Philippines?')
    await user.type(screen.getByLabelText('Correct answer'), 'Manila')
    await user.type(screen.getByLabelText('Also accept (comma separated)'), 'Maynila, City of Manila, ')
    await user.type(screen.getByLabelText('Wrong option 1'), 'Cebu')
    expect(screen.getByText(/Needs 2 more to run as multiple choice/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Wrong option 2'), 'Davao')
    await user.type(screen.getByLabelText('Wrong option 3'), 'Iloilo')
    expect(screen.getByText(/Has 3 wrong options/)).toBeInTheDocument()
    await user.click(save())

    expect(await screen.findByText('Question added')).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(screen.getByText('Capital of the Philippines?')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'POST')).toMatchObject({
      path: '/api/banks/1/questions',
      body: {
        format: 'objective',
        prompt: 'Capital of the Philippines?',
        answer: 'Manila',
        items: [],
        wrongOptions: ['Cebu', 'Davao', 'Iloilo'],
        acceptedAnswers: ['Maynila', 'City of Manila'],
        explanation: '',
      },
    })
    expect(write()).toHaveFocus()
  })

  it('adds an enumeration question, with rows added and removed', async () => {
    const { api, user } = await open()

    await user.click(write())
    await user.click(screen.getByRole('tab', { name: 'Enumeration' }))
    await user.type(screen.getByLabelText('Question'), 'Name the branches.')
    expect(screen.getAllByLabelText(/^Item \d$/)).toHaveLength(3)
    await user.click(screen.getByRole('button', { name: 'Remove item 3' }))
    expect(screen.queryByRole('button', { name: /Remove item/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add item' }))
    expect(screen.getByLabelText('Item 3')).toHaveFocus()
    await user.type(screen.getByLabelText('Item 1'), 'Executive')
    await user.type(screen.getByLabelText('Item 3'), 'Judiciary')
    await user.click(save())

    expect(await screen.findByText('Question added')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'POST')?.body).toMatchObject({
      format: 'enumeration',
      answer: '',
      items: ['Executive', 'Judiciary'],
      wrongOptions: [],
      acceptedAnswers: [],
    })
    expect(screen.getByRole('listitem')).toHaveTextContent('AnswerExecutive; Judiciary')
  })

  it('adds a true or false question', async () => {
    const { api, user } = await open()

    await user.click(write())
    await user.type(screen.getByLabelText('Question'), 'Half-typed')
    await user.click(screen.getByRole('tab', { name: 'True or false' }))
    // What was typed stays when the format changes.
    expect(screen.getByLabelText('Statement')).toHaveValue('Half-typed')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Pick True or False.')

    await user.click(screen.getByRole('tab', { name: 'False' }))
    await user.click(save())

    expect(await screen.findByText('Question added')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'POST')?.body).toMatchObject({ format: 'trueFalse', answer: 'False' })
    expect(screen.getByRole('listitem')).toHaveTextContent('AnswerFalse')
  })

  it('shows one error at a time, in the order of the fields', async () => {
    const { api, user } = await open()
    await user.click(write())

    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Write the question.')

    await user.type(screen.getByLabelText('Question'), 'Q')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Write the correct answer.')

    await user.type(screen.getByLabelText('Correct answer'), 'José')
    await user.type(screen.getByLabelText('Wrong option 2'), ' JOSE ')
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('A wrong option matches the answer.')

    await user.click(screen.getByRole('tab', { name: 'Enumeration' }))
    await user.click(save())
    expect(screen.getByRole('alert')).toHaveTextContent('Add at least 2 items.')
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('refuses a question over 1,000 characters', async () => {
    const { api, user } = await open()
    await user.click(write())

    await user.click(screen.getByLabelText('Question'))
    await user.paste('a'.repeat(1001))
    await user.click(save())

    expect(screen.getByRole('alert')).toHaveTextContent('Keep the question under 1,000 characters.')
    expect(api.calls.some((c) => c.method === 'POST')).toBe(false)
  })

  it('shows the server’s error in the editor and keeps what was typed', async () => {
    const { user } = await open({
      replies: {
        replies: {
          'POST /api/banks/1/questions': problem(400, 'validation_failed', { answer: ['answer_required'] }),
        },
      },
    })
    await user.click(write())
    await user.type(screen.getByLabelText('Question'), 'Q')
    await user.type(screen.getByLabelText('Correct answer'), 'A')

    await user.click(save())

    expect(await screen.findByRole('alert')).toHaveTextContent('Write the correct answer.')
    expect(screen.getByLabelText('Correct answer')).toHaveValue('A')
  })

  it('warns when the answer changes, until the explanation is edited', async () => {
    const { api, user } = await open({ questions: [aQuestion(10, 1, { explanation: 'He led the revolution.' })] })

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    expect(screen.getByRole('heading', { name: 'Edit question' })).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).toContainElement(editor())
    expect(warning()).not.toBeInTheDocument()

    await user.type(screen.getByLabelText('Correct answer'), ' y Famy')
    expect(warning()).toBeInTheDocument()

    await user.type(screen.getByLabelText('Explanation (optional)'), ' In 1899.')
    expect(warning()).not.toBeInTheDocument()

    await user.click(save())
    expect(await screen.findByText('Question saved')).toBeInTheDocument()
    expect(api.calls.find((c) => c.method === 'PUT')).toMatchObject({
      path: '/api/questions/10',
      body: { answer: 'Emilio Aguinaldo y Famy', explanation: 'He led the revolution. In 1899.' },
    })
    expect(screen.getByRole('button', { name: 'Edit' })).toHaveFocus()
  })

  it('keeps warning about a flagged question', async () => {
    const { user } = await open({ questions: [aQuestion(10, 1, { explanation: 'Why', checkExplanation: true })] })

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(warning()).toBeInTheDocument()
  })

  it('shows the source of a generated question', async () => {
    const { user } = await open({
      questions: [aQuestion(10, 1, { origin: 'basic', sourceExcerpt: 'Aguinaldo became President.' })],
    })

    await user.click(screen.getByRole('button', { name: 'Edit' }))

    expect(within(editor()).getByRole('heading')).toHaveTextContent('Edit question · generated, every field is editable')
    expect(within(editor()).getByText('Aguinaldo became President.')).toBeInTheDocument()
  })

  it('has one editor open at a time, and Cancel changes nothing', async () => {
    const { api, user } = await open({ questions: [aQuestion(10, 1)] })

    await user.click(screen.getByRole('button', { name: 'Edit' }))
    await user.click(write())
    expect(screen.getAllByRole('form')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'New question' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('form')).not.toBeInTheDocument()
    expect(api.calls.some((c) => c.method !== 'GET')).toBe(false)
  })

  it('asks before deleting a question', async () => {
    const { api, user } = await open({ questions: [aQuestion(10, 1)] })

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    const confirm = screen.getByRole('alertdialog', { name: 'Delete this question?' })
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }))

    expect(await screen.findByText('Question deleted')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('No questions yet. Write one, open Generate drafts to make them from your notes, or Import a test you already have.')).toBeInTheDocument())
    expect(api.calls.find((c) => c.method === 'DELETE')?.path).toBe('/api/questions/10')
  })

  it('translates True and False but never the question', async () => {
    fakeApi({
      signedIn: true,
      language: 'tl',
      banks: [history],
      questions: [aQuestion(10, 1, { format: 'trueFalse', prompt: 'The sky is blue.', answer: 'True', wrongOptions: [] })],
    })
    renderApp('/banks/1')

    const card = await screen.findByRole('listitem')

    expect(card).toHaveTextContent('Tama o Mali')
    expect(card).toHaveTextContent('SagotTama')
    expect(card).toHaveTextContent('The sky is blue.')
  })
})
