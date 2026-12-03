import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Check, Test, TestItem } from '../../api/attempts'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank } from '../../test/banks'
import { aResult } from '../../test/results'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'

const item = (position: number, more: Partial<TestItem>): TestItem => ({
  position,
  runAs: 'identification',
  prompt: `Question ${position}?`,
  choices: null,
  itemCount: null,
  language: 'en',
  check: null,
  ...more,
})

const choice = item(1, {
  runAs: 'multipleChoice',
  prompt: 'Who became the first President of the Philippines in 1899?',
  choices: ['José Rizal', 'Emilio Aguinaldo', 'Andres Bonifacio', 'Apolinario Mabini'],
})
const typed = item(2, { prompt: 'Who wrote Noli Me Tangere?' })
const listed = item(3, { runAs: 'enumeration', prompt: 'Name the three branches.', itemCount: 3 })
const truth = item(4, { runAs: 'trueFalse', prompt: 'Noli Me Tangere was published in 1887.' })

const aTest = (more: Partial<Test> = {}): Test => ({
  attemptId: 88,
  bankId: 1,
  shareCode: null,
  bankName: 'Philippine History',
  hue: 1,
  style: 'multipleChoice',
  mode: 'practice',
  delivery: 'text',
  startedAt: '2026-12-02T07:00:00Z',
  deadlineAt: null,
  secondsLeft: null,
  items: [choice, typed, listed, truth],
  inARow: 0,
  ...more,
})

const aCheck = (position: number, more: Partial<Check> = {}): Check => ({
  position,
  score: 1,
  hit: null,
  total: null,
  matchedBy: null,
  correctAnswer: 'Emilio Aguinaldo',
  correctItems: null,
  explanation: null,
  sourceExcerpt: null,
  inARow: 0,
  bestRun: 0,
  response: { choice: null, text: null, items: null },
  ...more,
})

const ok = (body: unknown) => ({ status: 200, body })

const TEST = 'GET /api/attempts/88/test'
const CHECK = 'POST /api/attempts/88/check'
const SUBMIT = 'POST /api/attempts/88/submit'
const LEAVE = 'DELETE /api/attempts/88'

type Replies = NonNullable<Parameters<typeof fakeApi>[0]>['replies']

function open(test: Test = aTest(), replies: Replies = {}, language: 'en' | 'tl' = 'en') {
  const api = fakeApi({
    signedIn: true,
    language,
    banks: [aBank(1, 'Philippine History', { hue: 1 })],
    replies: { [TEST]: ok(test), [SUBMIT]: ok(aResult()), [LEAVE]: { status: 204 }, ...replies },
  })
  return { api, ...renderApp('/test/88') }
}

/** Keeps the replies to one call waiting until released. */
function hold(path: string) {
  const answer = globalThis.fetch
  let release = () => {}
  const gate = new Promise<void>((resolve) => (release = resolve))
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const response = await answer(url, init)
    if (url === path) await gate
    return response
  })
  return () => release()
}

const prompt = (text: string) => screen.findByRole('heading', { name: text, level: 2 })
const button = (name: string) => screen.getByRole('button', { name })
const radio = (name: string) => screen.getByRole('radio', { name })
const segment = (n: number) => button(`Question ${n}`)
const sent = (api: ReturnType<typeof fakeApi>, key: string) =>
  api.calls.filter((c) => `${c.method} ${c.path}` === key).map((c) => c.body)
const main = () => screen.getByRole('main')

describe('Taking a test', () => {
  it('shows the first question, with the navigation out of the way', async () => {
    open()
    await prompt(choice.prompt)

    expect(screen.getByRole('heading', { name: 'Philippine History', level: 1 })).toBeInTheDocument()
    expect(main()).toHaveTextContent('Practice')
    expect(main()).toHaveTextContent('01/ 4Multiple choice')
    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual([
      'AJosé Rizal',
      'BEmilio Aguinaldo',
      'CAndres Bonifacio',
      'DApolinario Mabini',
    ])
    expect(segment(1)).toHaveAttribute('aria-current', 'step')
    expect(button('Previous')).toBeDisabled()
    expect(button('Check answer')).toBeDisabled()
    expect(main()).toHaveTextContent('Keys: A–D to pick, Enter to check')
    expect(main()).toHaveTextContent('0 of 4 checked')
    expect(screen.queryByRole('timer')).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /SmartMock/ })).not.toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('SmartMock')
    // The account menu stays on desktop.
    expect(within(screen.getByRole('banner')).getByRole('button')).toBeInTheDocument()
  })

  it('has no tab bar on a phone', async () => {
    setScreenWidth(PHONE_WIDTH)
    open()
    await prompt(choice.prompt)

    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('banner')).queryByRole('button')).not.toBeInTheDocument()
  })

  it('checks a right choice, locks it and moves on', async () => {
    const check = aCheck(1, { response: { choice: 1, text: null, items: null }, explanation: 'He was sworn in at Malolos.' })
    const { api, user } = open(aTest(), { [CHECK]: ok(check) })
    await prompt(choice.prompt)

    await user.click(radio('Emilio Aguinaldo'))
    expect(radio('Emilio Aguinaldo')).toBeChecked()
    await user.click(button('Check answer'))

    expect(await screen.findByText('Tama!')).toBeInTheDocument()
    expect(sent(api, CHECK)).toEqual([{ position: 1, choice: 1 }])
    expect(main()).toHaveTextContent('He was sworn in at Malolos.')
    expect(main()).not.toHaveTextContent('Correct answer')
    expect(radio('Emilio Aguinaldo')).toHaveAttribute('data-state', 'right')
    screen.getAllByRole('radio').forEach((r) => expect(r).toBeDisabled())
    expect(segment(1)).toHaveAttribute('data-state', 'right')
    expect(main()).toHaveTextContent('1 of 4 checked')
    expect(button('Next question')).toHaveFocus()

    await user.keyboard('{Enter}')
    await prompt(typed.prompt)
    expect(segment(2)).toHaveAttribute('aria-current', 'step')

    // Going back shows it as it was left.
    await user.click(button('Previous'))
    expect(radio('Emilio Aguinaldo')).toHaveAttribute('data-state', 'right')
    expect(main()).toHaveTextContent('Tama!')
  })

  it('shows the right answer and the source after a wrong choice', async () => {
    const check = aCheck(1, {
      score: 0,
      sourceExcerpt: 'Emilio Aguinaldo became the first President.',
      response: { choice: 0, text: null, items: null },
    })
    const { user } = open(aTest(), { [CHECK]: ok(check) })
    await prompt(choice.prompt)

    await user.click(radio('José Rizal'))
    await user.click(button('Check answer'))

    expect(await screen.findByText('Not quite')).toBeInTheDocument()
    expect(main()).toHaveTextContent('Correct answer Emilio Aguinaldo')
    expect(main()).toHaveTextContent('Emilio Aguinaldo became the first President.')
    expect(radio('José Rizal')).toHaveAttribute('data-state', 'wrong')
    expect(radio('Emilio Aguinaldo')).toHaveAttribute('data-state', 'right')
    expect(segment(1)).toHaveAttribute('data-state', 'wrong')
  })

  it.each([
    ['typo', true],
    ['alternate', true],
    ['exact', false],
  ] as const)('says an answer matched as %s was counted: %s', async (matchedBy, counted) => {
    const check = aCheck(2, { matchedBy, correctAnswer: 'José Rizal', response: { choice: null, text: 'Jose Rizl', items: null } })
    const { api, user } = open(aTest({ items: [typed, truth] }), { [CHECK]: ok(check) })
    await prompt(typed.prompt)

    const box = screen.getByRole('textbox', { name: 'Your answer' })
    expect(box).toHaveFocus()
    expect(box).toHaveAttribute('placeholder', 'Type your answer')
    await user.type(box, 'Jose Rizl{Enter}')

    expect(await screen.findByText(/Tama!|Nice!/)).toBeInTheDocument()
    expect(sent(api, CHECK)).toEqual([{ position: 2, text: 'Jose Rizl' }])
    expect(box).toBeDisabled()
    expect(screen.queryByText('Counted as correct. Saved answer: José Rizal') !== null).toBe(counted)
  })

  it('marks an enumeration partly right', async () => {
    const check = aCheck(3, {
      score: 0.67,
      hit: 2,
      total: 3,
      correctAnswer: 'Executive; Legislative; Judicial',
      correctItems: ['Executive', 'Legislative', 'Judicial'],
      response: { choice: null, text: null, items: ['judicial', '', 'executive'] },
    })
    const { api, user } = open(aTest({ items: [listed] }), { [CHECK]: ok(check) })
    await prompt(listed.prompt)

    expect(main()).toHaveTextContent('Enumeration · 3 items, any order')
    await user.type(screen.getByRole('textbox', { name: 'Item 1' }), 'judicial')
    await user.type(screen.getByRole('textbox', { name: 'Item 3' }), 'executive{Enter}')

    expect(await screen.findByText('Partly right · 2 of 3 items')).toBeInTheDocument()
    expect(sent(api, CHECK)).toEqual([{ position: 3, items: ['judicial', '', 'executive'] }])
    expect(main()).toHaveTextContent('Correct answer Executive; Legislative; Judicial')
    expect(segment(1)).toHaveAttribute('data-state', 'partly')
    expect(screen.getByRole('textbox', { name: 'Item 2' })).toBeDisabled()
  })

  it('picks with A to D or 1 to 4, and with the arrows', async () => {
    const { user } = open()
    await prompt(choice.prompt)

    await user.keyboard('c')
    expect(radio('Andres Bonifacio')).toBeChecked()
    await user.keyboard('1')
    expect(radio('José Rizal')).toBeChecked()
    await user.keyboard('D')
    expect(radio('Apolinario Mabini')).toBeChecked()
    await user.keyboard('e')
    expect(radio('Apolinario Mabini')).toBeChecked()

    radio('Apolinario Mabini').focus()
    await user.keyboard('{ArrowDown}')
    expect(radio('José Rizal')).toBeChecked()
    expect(radio('José Rizal')).toHaveFocus()
    await user.keyboard('{ArrowUp}')
    expect(radio('Apolinario Mabini')).toBeChecked()
  })

  it('leaves letters typed in a box alone', async () => {
    const { user } = open(aTest({ items: [typed, truth] }))
    await prompt(typed.prompt)

    await user.type(screen.getByRole('textbox'), 'abcd tfm 12')

    expect(screen.getByRole('textbox')).toHaveValue('abcd tfm 12')
  })

  it('picks True or False by key, and Enter checks and then goes on', async () => {
    const check = aCheck(4, { correctAnswer: 'True', response: { choice: null, text: 'True', items: null } })
    const { api, user } = open(aTest({ items: [truth, typed] }), { [CHECK]: ok(check) })
    await prompt(truth.prompt)
    expect(main()).toHaveTextContent('True or false')
    expect(main()).toHaveTextContent('Keys: T or F, Enter to check')

    await user.keyboard('f')
    expect(radio('False')).toBeChecked()
    await user.keyboard('t')
    expect(radio('True')).toBeChecked()
    await user.keyboard('2')
    expect(radio('False')).toBeChecked()
    await user.keyboard('1')
    await user.keyboard('{Enter}')

    await waitFor(() => expect(button('Next question')).toHaveFocus())
    expect(sent(api, CHECK)).toEqual([{ position: 4, text: 'True' }])
    await user.keyboard('{Enter}')
    await prompt(typed.prompt)
  })

  it('uses Tama and Mali in Tagalog, with T and M', async () => {
    const check = aCheck(4, { score: 0, correctAnswer: 'True', response: { choice: null, text: 'False', items: null } })
    const { user } = open(aTest({ items: [truth] }), { [CHECK]: ok(check) }, 'tl')
    await prompt(truth.prompt)

    expect(screen.getAllByRole('radio').map((r) => r.textContent)).toEqual(['TTama', 'MMali'])
    expect(main()).toHaveTextContent('Keys: T o M, Enter para suriin')
    await user.keyboard('m')
    await user.click(button('Suriin ang sagot'))

    expect(await screen.findByText('Hindi pa tama')).toBeInTheDocument()
    expect(main()).toHaveTextContent('Tamang sagot Tama')
  })

  it('checks once for a double tap', async () => {
    const { api, user } = open(aTest(), { [CHECK]: ok(aCheck(1)) })
    await prompt(choice.prompt)
    const release = hold('/api/attempts/88/check')

    await user.keyboard('b')
    await user.keyboard('{Enter}{Enter}')
    await user.keyboard('c')
    expect(button('Check answer')).toBeDisabled()
    release()

    await screen.findByText('Tama!')
    expect(sent(api, CHECK)).toHaveLength(1)
  })

  it('counts answers in a row from 2, and starts again after a miss', async () => {
    const items = [1, 2, 3, 4].map((position) => item(position, {}))
    const { api, user } = open(aTest({ items }))
    await prompt('Question 1?')
    const counter = () => screen.queryByTestId('in-a-row')

    /** Types an answer, checks it against this grade and waits for it. */
    async function answer(position: number, score: number, inARow: number) {
      api.replies[CHECK] = ok(aCheck(position, { score, inARow, response: { choice: null, text: 'x', items: null } }))
      await user.type(screen.getByRole('textbox'), 'x{Enter}')
      await waitFor(() => expect(button(position === 4 ? 'See results' : 'Next question')).toHaveFocus())
    }

    await answer(1, 1, 1)
    expect(counter()).not.toBeInTheDocument()
    await user.keyboard('{Enter}')
    await answer(2, 1, 2)
    expect(counter()).toHaveTextContent('2 in a row')
    await user.keyboard('{Enter}')
    // It stays while the next question is being answered.
    expect(counter()).toHaveTextContent('2 in a row')
    await answer(3, 1, 3)
    expect(counter()).toHaveTextContent('3 in a row')
    await user.keyboard('{Enter}')
    await answer(4, 0, 0)
    expect(counter()).not.toBeInTheDocument()
  })

  it('keeps the count after a refresh, in Tagalog too', async () => {
    open(aTest({ inARow: 4 }), {}, 'tl')
    await prompt(choice.prompt)

    await waitFor(() => expect(main()).toHaveTextContent('4 sunod-sunod'))
  })

  it('has no count in an exam', async () => {
    open(aTest({ mode: 'exam', inARow: 4 }))
    await prompt(choice.prompt)

    expect(main()).not.toHaveTextContent('in a row')
  })

  it('takes the current count when the answer was already checked', async () => {
    const { api, user } = open(aTest(), { [CHECK]: problem(409, 'already_checked') })
    await prompt(choice.prompt)
    // Checked before another answer, so the count it stored is behind.
    const checked = aCheck(1, { inARow: 1, response: { choice: 1, text: null, items: null } })
    api.replies[TEST] = ok(aTest({ items: [{ ...choice, check: checked }, typed], inARow: 2 }))

    await user.keyboard('b{Enter}')

    await waitFor(() => expect(main()).toHaveTextContent('2 in a row'))
  })

  it('carries on after a refresh at the first unchecked question', async () => {
    const checked = { ...choice, check: aCheck(1, { response: { choice: 1, text: null, items: null } }) }
    const { user } = open(aTest({ items: [checked, typed] }))
    await prompt(typed.prompt)

    expect(main()).toHaveTextContent('1 of 2 checked')
    await user.click(segment(1))
    expect(radio('Emilio Aguinaldo')).toBeChecked()
    expect(radio('Emilio Aguinaldo')).toHaveAttribute('data-state', 'right')
    expect(main()).toHaveTextContent('Tama!')
  })

  it('shows the stored grade when the answer was already checked', async () => {
    const { api, user } = open(aTest(), { [CHECK]: problem(409, 'already_checked') })
    await prompt(choice.prompt)
    const checked = aCheck(1, { score: 0, response: { choice: 0, text: null, items: null } })
    api.replies[TEST] = ok(aTest({ items: [{ ...choice, check: checked }, typed] }))

    await user.keyboard('b{Enter}')

    expect(await screen.findByText('Not quite')).toBeInTheDocument()
    expect(radio('José Rizal')).toBeChecked()
  })

  it('keeps the answer and says why when a check fails', async () => {
    const { user } = open(aTest(), { [CHECK]: problem(500, 'server_error') })
    await prompt(choice.prompt)

    await user.keyboard('b{Enter}')

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(radio('Emilio Aguinaldo')).toBeChecked()
    expect(button('Check answer')).toBeEnabled()
  })

  it('puts See results where Skip was on the last question, and asks about blanks', async () => {
    const { api, user, router } = open(aTest({ items: [choice, typed, truth] }))
    await prompt(choice.prompt)
    expect(screen.queryByRole('button', { name: 'See results' })).not.toBeInTheDocument()
    await user.click(button('Skip'))
    await user.click(button('Skip'))
    await prompt(truth.prompt)
    expect(screen.queryByRole('button', { name: 'Skip' })).not.toBeInTheDocument()

    await user.click(button('See results'))
    const confirm = screen.getByRole('alertdialog', { name: '3 unanswered. See results anyway?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(sent(api, SUBMIT)).toEqual([])

    // An answer typed but not checked still counts.
    await user.click(radio('True'))
    await user.click(button('See results'))
    const again = screen.getByRole('alertdialog', { name: '2 unanswered. See results anyway?' })
    await user.click(within(again).getByRole('button', { name: 'See results' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    expect(sent(api, SUBMIT)).toEqual([{ answers: [{ position: 4, text: 'True' }], timedOut: false }])
    expect(await screen.findByRole('heading', { name: 'Excellent!', level: 1 })).toBeInTheDocument()
  })

  it('goes straight to the results when nothing is blank', async () => {
    const checked = { ...choice, check: aCheck(1, { response: { choice: 1, text: null, items: null } }) }
    const { api, user, router } = open(aTest({ items: [checked] }))
    await prompt(choice.prompt)

    await user.click(button('See results'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    // What was checked is already graded.
    expect(sent(api, SUBMIT)).toEqual([{ answers: [], timedOut: false }])
  })

  it('keeps an exam to itself until it is submitted', async () => {
    const { api, user, router } = open(aTest({ mode: 'exam' }))
    await prompt(choice.prompt)
    expect(main()).toHaveTextContent('Exam')
    expect(main()).toHaveTextContent('0 of 4 answered')
    expect(main()).toHaveTextContent('Keys: A–D to pick, Enter to go on')
    expect(screen.queryByRole('button', { name: 'Check answer' })).not.toBeInTheDocument()

    await user.keyboard('{Enter}')
    expect(segment(1)).toHaveAttribute('aria-current', 'step')
    await user.keyboard('b{Enter}')
    await prompt(typed.prompt)
    expect(segment(1)).toHaveAttribute('data-state', 'answered')
    expect(main()).toHaveTextContent('1 of 4 answered')

    await user.type(screen.getByRole('textbox'), 'Rizal{Enter}')
    await prompt(listed.prompt)
    await user.click(button('Next'))
    await prompt(truth.prompt)
    expect(screen.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument()

    await user.click(button('Submit exam'))
    const confirm = screen.getByRole('alertdialog', { name: '2 unanswered. Submit anyway?' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))

    await user.keyboard('t{Enter}')
    const asked = screen.getByRole('alertdialog', { name: '1 unanswered. Submit anyway?' })
    await user.click(within(asked).getByRole('button', { name: 'Submit' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    expect(sent(api, CHECK)).toEqual([])
    expect(sent(api, SUBMIT)).toEqual([
      {
        answers: [
          { position: 1, choice: 1 },
          { position: 2, text: 'Rizal' },
          { position: 4, text: 'True' },
        ],
        timedOut: false,
      },
    ])
  })

  it('asks simply when an exam is all answered', async () => {
    const { user } = open(aTest({ mode: 'exam', items: [truth] }))
    await prompt(truth.prompt)

    await user.keyboard('t')
    await user.click(button('Submit exam'))

    expect(screen.getByRole('alertdialog', { name: 'Submit your exam?' })).toBeInTheDocument()
  })

  it('keeps the answers when a submit fails', async () => {
    const { api, user, router } = open(aTest({ mode: 'exam', items: [truth] }), { [SUBMIT]: problem(500, 'server_error') })
    await prompt(truth.prompt)
    await user.keyboard('t')

    await user.click(button('Submit exam'))
    await user.click(button('Submit'))
    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(radio('True')).toBeChecked()

    api.replies[SUBMIT] = problem(409, 'already_finished')
    await user.click(button('Submit exam'))
    await user.click(button('Submit'))
    // The first try got through after all.
    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
  })

  it.each([
    [1, null, '/banks/1'],
    [null, null, '/banks'],
    [null, 'K7QX4M2P', '/s/K7QX4M2P'],
    // The owner testing their own code goes back to what they started from.
    [1, 'K7QX4M2P', '/s/K7QX4M2P'],
  ])('leaves after asking: bank %s, code %s, back to %s', async (bankId, shareCode, path) => {
    const { api, user, router } = open(aTest({ bankId, shareCode }))
    await prompt(choice.prompt)

    await user.click(button('Leave'))
    const confirm = screen.getByRole('alertdialog', { name: 'Leave this test? Your answers won’t be saved.' })
    await user.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(sent(api, LEAVE)).toEqual([])

    await user.click(button('Leave'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Leave' }))

    await waitFor(() => expect(router.state.location.pathname).toBe(path))
    expect(sent(api, LEAVE)).toHaveLength(1)
  })

  it('stays in the test when leaving fails', async () => {
    const { user, router } = open(aTest(), { [LEAVE]: problem(500, 'server_error') })
    await prompt(choice.prompt)

    await user.click(button('Leave'))
    await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Leave' }))

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/test/88')
    expect(button('Leave')).toBeEnabled()
  })

  it('shows the time left, and turns red under a minute', async () => {
    open(aTest({ secondsLeft: 300 }))
    await prompt(choice.prompt)

    expect(screen.getByRole('timer', { name: 'Time left' })).toHaveTextContent('05:00')
    expect(screen.getByRole('timer')).not.toHaveAttribute('data-low')
  })

  it('submits by itself when the time runs out', async () => {
    const { api, user, router } = open(aTest({ mode: 'exam', secondsLeft: 1 }))
    await prompt(choice.prompt)
    expect(screen.getByRole('timer')).toHaveTextContent('00:01')
    expect(screen.getByRole('timer')).toHaveAttribute('data-low')
    await user.keyboard('b')

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'), { timeout: 3000 })
    expect(sent(api, SUBMIT)).toEqual([{ answers: [{ position: 1, choice: 1 }], timedOut: true }])
  })

  it('offers to send again if the time ran out and sending failed', async () => {
    const { api, user, router } = open(aTest({ secondsLeft: 0 }), { [SUBMIT]: problem(500, 'server_error') })

    expect(await screen.findByRole('alert')).toHaveTextContent('Time’s up, but your answers weren’t sent.')
    screen.getAllByRole('radio').forEach((r) => expect(r).toBeDisabled())
    api.replies[SUBMIT] = ok(aResult())
    await user.click(button('Try again'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    expect(sent(api, SUBMIT)).toEqual([
      { answers: [], timedOut: true },
      { answers: [], timedOut: true },
    ])
  })

  it('submits once when the time runs out during a submit', async () => {
    const { api, user, router } = open(aTest({ mode: 'exam', secondsLeft: 1, items: [truth] }))
    await prompt(truth.prompt)
    const release = hold('/api/attempts/88/submit')

    await user.click(button('Submit exam'))
    await user.click(button('Submit'))
    expect(await screen.findByText('Time’s up. Your answers are being submitted.', {}, { timeout: 3000 })).toBeInTheDocument()
    release()

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    expect(sent(api, SUBMIT)).toHaveLength(1)
  })

  it('submits when the server says the time is up', async () => {
    const { api, user, router } = open(aTest({ secondsLeft: 300 }), { [CHECK]: problem(409, 'time_up') })
    await prompt(choice.prompt)

    await user.keyboard('b{Enter}')

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
    expect(sent(api, SUBMIT)).toEqual([{ answers: [{ position: 1, choice: 1 }], timedOut: true }])
  })

  it('sends a finished test to its result', async () => {
    const { router } = open(aTest(), { [TEST]: problem(409, 'already_finished') })

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
  })

  it('doesn’t find a test that isn’t yours', async () => {
    open(aTest(), { [TEST]: problem(404, 'not_found') })

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that page.' })).toBeInTheDocument()
  })

  it('offers to try again, or go back, when the test won’t load', async () => {
    const { api, user } = open(aTest(), { [TEST]: problem(500, 'server_error') })

    expect(await screen.findByRole('alert', {}, { timeout: 3000 })).toHaveTextContent('Something went wrong. Try again.')
    expect(screen.getByRole('link', { name: 'All banks' })).toHaveAttribute('href', '/banks')
    api.replies[TEST] = ok(aTest())
    await user.click(button('Try again'))

    await prompt(choice.prompt)
  })
})
