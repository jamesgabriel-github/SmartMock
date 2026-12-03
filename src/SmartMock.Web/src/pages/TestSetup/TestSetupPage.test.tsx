import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'
import { installSpeech } from '../../test/speech'

const history = aBank(1, 'Philippine History', { hue: 1 })
const biology = aBank(2, 'Biology', { hue: 2, bestPercent: 80 })
const empty = aBank(3, 'Empty')

const ready = (bankId: number, count: number, from = bankId * 100) =>
  Array.from({ length: count }, (_, i) => aQuestion(from + i, bankId))

const questions = [...ready(1, 12), ...ready(2, 3), aQuestion(300, 3, { status: 'draft' })]

const setup = (path = '/test/new?bankId=1', more: Parameters<typeof fakeApi>[0] = {}) => {
  const api = fakeApi({ signedIn: true, banks: [history, biology, empty], questions, ...more })
  return { api, ...renderApp(path) }
}

const heading = (name: string) => screen.findByRole('heading', { name, level: 1 })
const count = () => screen.getByRole('spinbutton')
const start = () => screen.getByRole('button', { name: /^Start / })
const choice = (name: RegExp) => screen.getByRole('button', { name })
const started = { status: 201, body: { attemptId: 88 } }

describe('Test setup', () => {
  it('starts with the bank asked for and the usual settings', async () => {
    setup()
    await heading('Philippine History')

    expect(screen.getByRole('main')).toHaveTextContent('12 ready questions·no tests yet')
    expect(screen.getByLabelText('Bank')).toHaveValue('1')
    expect(choice(/^Multiple choice/)).toHaveAttribute('aria-pressed', 'true')
    expect(choice(/^Practice/)).toHaveAttribute('aria-pressed', 'true')
    expect(count()).toHaveValue(10)
    expect(screen.getByLabelText('Number of questions (max 12)')).toBe(count())
    expect(screen.getByLabelText('Timer')).toHaveDisplayValue('No timer')
    expect(screen.getByRole('checkbox', { name: 'Shuffle questions' })).toBeChecked()
    expect(start()).toHaveTextContent('Start practice · 10 questions')
  })

  it('offers only banks with Ready questions, and shows the best score', async () => {
    const { user } = setup()
    await heading('Philippine History')

    const options = within(screen.getByLabelText('Bank')).getAllByRole('option')
    expect(options.map((o) => o.textContent)).toEqual(['Philippine History (12 ready)', 'Biology (3 ready)'])

    await user.selectOptions(screen.getByLabelText('Bank'), '2')

    expect(await heading('Biology')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('3 ready questions·your best is 80%')
    expect(count()).toHaveValue(3)
  })

  it('keeps the number of questions within the bank', async () => {
    const { user } = setup()
    await heading('Philippine History')

    await user.clear(count())
    expect(count()).toHaveValue(null)
    await user.type(count(), '50')
    expect(count()).toHaveValue(12)

    await user.selectOptions(screen.getByLabelText('Bank'), '2')
    expect(count()).toHaveValue(3)
    await user.selectOptions(screen.getByLabelText('Bank'), '1')
    expect(count()).toHaveValue(12)

    await user.clear(count())
    await user.type(count(), '0')
    expect(count()).toHaveValue(1)
    expect(start()).toHaveTextContent('Start practice · 1 question')

    await user.clear(count())
    await user.tab()
    expect(count()).toHaveValue(10)
  })

  it('says which questions will run as identification in a multiple-choice test', async () => {
    const without = { canBeMultipleChoice: false, wrongOptions: [] }
    const { user } = setup('/test/new?bankId=1', {
      banks: [history],
      questions: [aQuestion(1, 1), aQuestion(2, 1, without), aQuestion(3, 1, { ...without, status: 'draft' })],
    })

    expect(
      await screen.findByText(
        '1 question without 3 wrong options will run as identification. Enumeration and true-or-false keep their own format.',
      ),
    ).toBeInTheDocument()

    await user.click(choice(/^Identification/))

    expect(screen.getByText('Enumeration and true-or-false keep their own format.')).toBeInTheDocument()
  })

  it('sends the settings and opens the test', async () => {
    const { user, router, api } = setup('/test/new?bankId=1', { replies: { 'POST /api/attempts': started } })
    await heading('Philippine History')

    await user.click(choice(/^Identification/))
    await user.click(choice(/^Exam/))
    await user.clear(count())
    await user.type(count(), '5')
    await user.selectOptions(screen.getByLabelText('Timer'), '15 minutes')
    await user.click(screen.getByRole('checkbox', { name: 'Shuffle questions' }))
    expect(start()).toHaveTextContent('Start exam · 5 questions')
    await user.click(start())

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/88'))
    expect(api.calls.find((c) => c.method === 'POST')).toMatchObject({
      path: '/api/attempts',
      body: {
        bankId: 1,
        style: 'identification',
        mode: 'exam',
        count: 5,
        shuffle: false,
        timerMinutes: 15,
        delivery: 'text',
      },
    })
  })

  it('says why a test could not start, with the number the bank has now', async () => {
    const { user, api, router } = setup('/test/new?bankId=1', {
      replies: { 'POST /api/attempts': problem(400, 'validation_failed', { count: ['count_invalid'] }) },
    })
    await heading('Philippine History')
    // Questions went back to draft somewhere else.
    api.store.questions = api.store.questions.filter((q) => q.bankId !== 1 || q.id < 104)

    await user.click(start())

    expect(await screen.findByText('Pick between 1 and 4 questions.')).toBeInTheDocument()
    expect(count()).toHaveValue(4)
    expect(router.state.location.pathname).toBe('/test/new')
  })

  it('picks the first bank with Ready questions when the one asked for has none', async () => {
    const { user, router } = setup('/test/new?bankId=3')

    await heading('Philippine History')
    await user.click(screen.getByRole('link', { name: 'Back' }))

    expect(router.state.location.pathname).toBe('/banks/3')
  })

  it('says so when no bank has Ready questions', async () => {
    const { user, router } = setup('/test/new', { banks: [empty], questions: [] })

    expect(
      await screen.findByText('No bank has Ready questions yet. Mark some questions Ready first.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pick a bank', level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Start / })).not.toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Back' }))
    expect(router.state.location.pathname).toBe('/banks')
  })

  it('is in Tagalog for a Tagalog account', async () => {
    setup('/test/new?bankId=1', { language: 'tl' })
    await heading('Philippine History')

    expect(screen.getByRole('button', { name: /^Pagsasanay/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Simulan ang pagsasanay · 10 tanong' })).toBeInTheDocument()
  })
})

describe('Delivery', () => {
  const delivery = () => screen.getByRole('group', { name: 'Delivery' })
  const segments = () => within(delivery()).getAllByRole('button').map((b) => b.textContent)
  const voice = () => within(delivery()).getByRole('button', { name: 'Voice' })

  it('is only Text in a browser that cannot read aloud', async () => {
    setup()
    await heading('Philippine History')

    expect(segments()).toEqual(['Text'])
    expect(delivery()).not.toHaveAccessibleDescription()
  })

  it.each([
    [
      'can take spoken answers',
      true,
      'Questions are read aloud. Press the mic, say your answer, then confirm the words before they count.',
    ],
    [
      'can only read aloud',
      false,
      'This browser can read questions aloud but can’t take spoken answers here, so you’ll type them. Voice answers work in Chrome and Edge.',
    ],
  ])('offers Voice, and says what to expect when the browser %s', async (_, listens, hint) => {
    installSpeech({ listens })
    const { user, api, router } = setup('/test/new?bankId=1', { replies: { 'POST /api/attempts': started } })
    await heading('Philippine History')

    expect(segments()).toEqual(['Text', 'Voice'])
    expect(delivery()).not.toHaveAccessibleDescription()

    await user.click(voice())

    expect(voice()).toHaveAttribute('aria-pressed', 'true')
    expect(delivery()).toHaveAccessibleDescription(hint)

    await user.click(start())

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/88'))
    expect(api.calls.find((c) => c.method === 'POST')?.body).toMatchObject({ delivery: 'voice' })
  })
})

describe('Take a test', () => {
  it('opens setup from a bank card, and waits for a Ready question', async () => {
    const { user, router } = setup('/banks')
    const card = async (name: string) => within((await screen.findByRole('link', { name })).closest('li')!)

    expect((await card('Empty')).getByRole('button', { name: 'Take a test' })).toBeDisabled()
    await user.click((await card('Biology')).getByRole('button', { name: 'Take a test' }))

    expect(await heading('Biology')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?bankId=2')
  })

  it('opens setup from the bank page', async () => {
    const { user, router } = setup('/banks/2')

    await user.click(await screen.findByRole('button', { name: 'Take a test' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/new'))
    expect(router.state.location.search).toBe('?bankId=2')
  })

  it('cannot be pressed on a bank page with no Ready questions', async () => {
    setup('/banks/3')

    expect(await screen.findByRole('button', { name: 'Take a test' })).toBeDisabled()
  })
})
