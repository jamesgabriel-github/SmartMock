/* A guest from setup to result (docs/05 sections 5.9 to 5.11), and the two ways a session can have changed
   somewhere else. */
import { act, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Check, Test, TestItem, TestMode, TestResult } from '../../api/attempts'
import { meKey } from '../../api/session'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aResult } from '../../test/results'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'
import { aPreview } from '../../test/shares'
import { installSpeech } from '../../test/speech'

const PREVIEW = 'GET /api/shared/K7QX4M2P'
const START = 'POST /api/shared/K7QX4M2P/tests'
const CHECK = 'POST /api/shared/K7QX4M2P/guest-tests/g1/check'
const SUBMIT = 'POST /api/shared/K7QX4M2P/guest-tests/g1/submit'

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

const aTest = (more: Partial<Test> = {}): Test => ({
  attemptId: null,
  bankId: null,
  shareCode: 'K7QX4M2P',
  bankName: 'Philippine History',
  hue: 1,
  style: 'multipleChoice',
  mode: 'practice',
  delivery: 'text',
  startedAt: '2026-12-03T07:00:00Z',
  deadlineAt: null,
  secondsLeft: null,
  items: [choice, typed],
  inARow: 0,
  ...more,
})

const firstCheck: Check = {
  position: 1,
  score: 1,
  hit: null,
  total: null,
  matchedBy: null,
  correctAnswer: 'Emilio Aguinaldo',
  correctItems: null,
  explanation: 'He led the First Republic.',
  sourceExcerpt: null,
  inARow: 1,
  bestRun: 1,
  response: { choice: 1, text: null, items: null },
}

const aGuestResult = (more: Partial<TestResult> = {}) =>
  aResult({ id: null, bankId: null, bankExists: false, shareCode: 'K7QX4M2P', ...more })

const ok = (body: unknown) => ({ status: 200, body })
const started = (test: Test) => ({ status: 201, body: { guestTestId: 'g1', test } })
const dead = problem(404, 'share_not_found')
const gone = problem(404, 'guest_test_not_found')
const blocked = { ...problem(429, 'share_tries_used'), headers: { 'Retry-After': '600' } }

type Replies = NonNullable<Parameters<typeof fakeApi>[0]>['replies']

function openSetup(replies: Replies = {}, signedIn = false) {
  const api = fakeApi({
    signedIn,
    replies: {
      [PREVIEW]: ok(aPreview()),
      [START]: started(aTest()),
      [CHECK]: ok(firstCheck),
      [SUBMIT]: ok(aGuestResult()),
      ...replies,
    },
  })
  return { api, ...renderApp('/s/K7QX4M2P/test/new') }
}

type Opened = ReturnType<typeof openSetup>

const heading = (name: string, level = 1) => screen.findByRole('heading', { name, level })
const prompt = (text: string) => heading(text, 2)
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const noButton = (name: string) => expect(screen.queryByRole('button', { name })).not.toBeInTheDocument()
const main = () => screen.getByRole('main')
const sent = (api: Opened['api'], key: string) =>
  api.calls.filter((c) => `${c.method} ${c.path}` === key).map((c) => c.body)
const confetti = () => screen.queryByTestId('confetti')

/** From setup into a running test. */
async function openTest(test: Test = aTest(), replies: Replies = {}) {
  const opened = openSetup({ [START]: started(test), ...replies })
  await heading('Philippine History')
  await opened.user.click(button(/^Start /))
  await prompt(test.items[0].prompt)
  return opened
}

async function checkFirst({ user }: Opened) {
  await user.click(screen.getByRole('radio', { name: 'Emilio Aguinaldo' }))
  await user.click(button('Check answer'))
}

/** Sends an exam of one question with nothing answered. */
async function submitExam({ user }: Opened) {
  await user.click(button('Submit exam'))
  await user.click(button('Submit'))
}

const exam = (more: Partial<Test> = {}) => aTest({ mode: 'exam' as TestMode, items: [typed], ...more })

describe('a guest setting up a test', () => {
  it('needs no account, and offers only Text, saying voice needs one', async () => {
    installSpeech({ listens: true })
    const { router } = openSetup()
    await heading('Philippine History')

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')
    expect(main()).toHaveTextContent('Voice answers need an account. As a guest you answer by typing or tapping.')
    const delivery = screen.getByRole('group', { name: 'Delivery' })
    expect(within(delivery).getAllByRole('button').map((b) => b.textContent)).toEqual(['Text'])
    expect(screen.getByRole('banner')).toHaveTextContent('Guest')
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
  })

  it('says nothing about accounts to someone signed in', async () => {
    openSetup({}, true)
    await heading('Philippine History')

    expect(main()).not.toHaveTextContent('Voice answers need an account')
  })

  it('says when too many people are taking tests', async () => {
    const { user, router } = openSetup({ [START]: problem(503, 'guests_busy') })
    await heading('Philippine History')

    await user.click(button(/^Start /))

    expect(
      await screen.findByText('Too many people are taking tests right now. Try again in a few minutes.'),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')
  })
})

describe('a guest’s test', () => {
  it.each([
    ['desktop', undefined],
    ['phone', PHONE_WIDTH],
  ])('has nothing to navigate or log in with, on %s', async (_, width) => {
    if (width) setScreenWidth(width)
    const { api, router } = await openTest()

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test')
    expect(sent(api, START)).toEqual([
      { style: 'multipleChoice', mode: 'practice', count: 3, shuffle: true, timerMinutes: null, delivery: 'text' },
    ])
    const header = screen.getByRole('banner')
    expect(header).toHaveTextContent('Guest')
    expect(within(header).getByRole('group', { name: 'App language' })).toBeInTheDocument()
    noButton('Log in or sign up')
    expect(screen.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument()
  })

  it('checks each answer on the server in Practice, and shows it again after going back and forward', async () => {
    const opened = await openTest()
    const { api, router } = opened

    await checkFirst(opened)
    expect(await screen.findByText('He led the First Republic.')).toBeInTheDocument()
    expect(sent(api, CHECK)).toEqual([{ position: 1, choice: 1 }])

    await act(() => router.navigate(-1))
    await heading('Philippine History')
    await act(() => router.navigate(1))

    // On at the first question still open, with the checked one as it was.
    await prompt(typed.prompt)
    expect(main()).toHaveTextContent('1 of 2 checked')
    await opened.user.click(button('Question 1'))
    expect(screen.getByRole('radio', { name: 'Emilio Aguinaldo' })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByText('He led the First Republic.')).toBeInTheDocument()
    expect(sent(api, START)).toHaveLength(1)
    expect(sent(api, CHECK)).toHaveLength(1)
  })

  it('sends every answer at the end of an exam', async () => {
    const opened = await openTest(aTest({ mode: 'exam' }))
    const { api, user, router } = opened

    await user.click(screen.getByRole('radio', { name: 'Emilio Aguinaldo' }))
    await user.click(button('Next'))
    await user.type(screen.getByRole('textbox'), 'Jose Rizal')
    await submitExam(opened)

    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P/result'))
    expect(sent(api, SUBMIT)).toEqual([
      {
        answers: [
          { position: 1, choice: 1 },
          { position: 2, text: 'Jose Rizal' },
        ],
        timedOut: false,
      },
    ])
    expect(sent(api, CHECK)).toEqual([])
  })

  it('submits itself when the time runs out', async () => {
    const opened = openSetup({ [START]: started(exam({ secondsLeft: 0 })) })
    await heading('Philippine History')

    await opened.user.click(button(/^Start /))

    await waitFor(() => expect(opened.router.state.location.pathname).toBe('/s/K7QX4M2P/result'))
    expect(sent(opened.api, SUBMIT)).toEqual([{ answers: [], timedOut: true }])
  })

  it('submits when a check comes too late', async () => {
    const opened = await openTest(aTest(), { [CHECK]: problem(409, 'time_up') })

    await checkFirst(opened)

    await waitFor(() => expect(opened.router.state.location.pathname).toBe('/s/K7QX4M2P/result'))
    expect(sent(opened.api, SUBMIT)).toEqual([{ answers: [{ position: 1, choice: 1 }], timedOut: true }])
  })

  it('is left without telling the server, and is forgotten', async () => {
    const { api, user, router } = await openTest()
    const calls = api.calls.length

    await user.click(button('Leave'))
    await user.click(button('Leave'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P'))
    await heading('Philippine History')
    expect(api.calls.slice(calls).filter((c) => c.method !== 'GET')).toEqual([])
    await act(() => router.navigate('/s/K7QX4M2P/test'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P'))
  })

  it('stays when a call fails for some other reason', async () => {
    const opened = await openTest(aTest(), { [CHECK]: problem(429, 'rate_limited') })

    await checkFirst(opened)

    expect(await screen.findByText('Too many tries. Wait a while and try again.')).toBeInTheDocument()
    expect(opened.router.state.location.pathname).toBe('/s/K7QX4M2P/test')
    expect(button('Check answer')).toBeEnabled()
  })

  it('stays on screen when asking who is signed in fails', async () => {
    const { api, client } = await openTest()

    api.replies['GET /api/me'] = problem(500, 'server_error')
    await act(() => client.refetchQueries({ queryKey: meKey }))

    expect(client.getQueryState(meKey)?.status).toBe('error')
    expect(screen.getByRole('heading', { name: choice.prompt, level: 2 })).toBeInTheDocument()
  })
})

describe('a guest’s test that’s over before the end', () => {
  it.each(['check', 'submit'])('says sharing stopped, found out on %s', async (call) => {
    const opened =
      call === 'check' ? await openTest(aTest(), { [CHECK]: dead }) : await openTest(exam(), { [SUBMIT]: dead })
    const { api, user, router } = opened
    const asked = sent(api, PREVIEW).length

    await (call === 'check' ? checkFirst(opened) : submitExam(opened))

    expect(await heading('This test has ended.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Sharing may be off or may have ended, or the owner made a new code. Ask them for the current one.',
    )
    // The page says it, so there's no toast on top.
    for (const status of screen.queryAllByRole('status')) expect(status).not.toHaveTextContent('code')
    noButton('Log in or sign up')

    await user.click(button('Back to the start page'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    // The code is known to be dead, so it isn't asked about again.
    await act(() => router.navigate('/s/K7QX4M2P'))
    expect(await heading('This code doesn’t work.')).toBeInTheDocument()
    expect(sent(api, PREVIEW)).toHaveLength(asked)
  })

  it.each(['check', 'submit'])('says it ran out, found out on %s, and leads back to the bank', async (call) => {
    const opened =
      call === 'check' ? await openTest(aTest(), { [CHECK]: gone }) : await openTest(exam(), { [SUBMIT]: gone })

    await (call === 'check' ? checkFirst(opened) : submitExam(opened))

    expect(await heading('This test has ended.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Start it again with the share code.')
    noButton('Back to the start page')

    await opened.user.click(button('Back to shared bank'))
    await waitFor(() => expect(opened.router.state.location.pathname).toBe('/s/K7QX4M2P'))
    expect(await screen.findByRole('button', { name: 'Take a test' })).toBeInTheDocument()
  })

  it('says codes are blocked when that’s the answer', async () => {
    const opened = await openTest(aTest(), { [CHECK]: blocked })

    await checkFirst(opened)

    expect(await heading('Too many codes didn’t work.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Wait 10 minutes before trying another code.')
  })
})

describe('a guest’s result', () => {
  async function openResult() {
    const opened = await openTest(exam())
    await submitExam(opened)
    await heading('Excellent!')
    return opened
  }

  it('says it isn’t saved, and leads back to the shared bank', async () => {
    const { user, router } = await openResult()

    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/result')
    expect(main()).toHaveTextContent(
      'You took this test as a guest, so this result isn’t saved. Make a free account to keep your scores, build your own banks and answer by voice.',
    )
    expect(screen.getByRole('link', { name: 'Philippine History' })).toHaveAttribute('href', '/s/K7QX4M2P')
    expect(button('Back to shared bank')).toBeInTheDocument()
    expect(button('Log in or sign up')).toBeInTheDocument()

    await user.click(button('Take another test'))
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')
  })

  it('is still there after a look at sign up, without the confetti again', async () => {
    const { user, router } = await openResult()
    expect(confetti()).toBeInTheDocument()

    await user.click(button('Sign up or log in'))
    expect(router.state.location.pathname).toBe('/signup')
    expect(await screen.findByRole('heading', { name: 'Make your account' })).toBeInTheDocument()
    await act(() => router.navigate(-1))

    expect(await heading('Excellent!')).toBeInTheDocument()
    expect(confetti()).not.toBeInTheDocument()
  })

  it('is forgotten on signing in', async () => {
    const { api, client, router } = await openResult()

    api.signedIn = true
    await act(() => client.refetchQueries({ queryKey: meKey }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P'))
  })

  it.each([
    ['a guest', 'test', false],
    ['a guest', 'result', false],
    ['someone signed in', 'test', true],
    ['someone signed in', 'result', true],
  ])('goes back to the preview when %s loads /%s afresh', async (_, page, signedIn) => {
    fakeApi({ signedIn, replies: { [PREVIEW]: ok(aPreview()) } })
    const { router } = renderApp(`/s/K7QX4M2P/${page}`)

    await heading('Philippine History')
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
  })
})

describe('a session that changed somewhere else', () => {
  it('goes to log in when starting finds nobody signed in', async () => {
    const { api, user, router } = openSetup({}, true)
    await heading('Philippine History')

    api.signedIn = false
    await user.click(button(/^Start /))

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?next=%2Fs%2FK7QX4M2P%2Ftest%2Fnew')
  })

  it('opens an ordinary test when starting finds someone signed in', async () => {
    const test = aTest({ attemptId: 88 })
    const { api, user, router } = openSetup({
      [START]: { status: 201, body: test },
      'GET /api/attempts/88/test': ok(test),
    })
    await heading('Philippine History')

    api.signedIn = true
    await user.click(button(/^Start /))

    await prompt(choice.prompt)
    expect(router.state.location.pathname).toBe('/test/88')
    noButton('Log in or sign up')
  })
})
