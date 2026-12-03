import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Test, TestResult } from '../../api/attempts'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank } from '../../test/banks'
import { aResult, aResultItem } from '../../test/results'
import { setReducedMotion } from '../../test/screen'

const RESULT = 'GET /api/attempts/88'

/** Four questions, one of each way of running: right, wrong, partly right and left blank. */
const mixed = aResult({
  mode: 'exam',
  questionCount: 4,
  score: 1.67,
  percent: 42,
  verdict: 'keepReviewing',
  fullyCorrect: 1,
  byType: [
    { runAs: 'multipleChoice', got: 1, of: 1 },
    { runAs: 'identification', got: 0, of: 1 },
    { runAs: 'enumeration', got: 0.67, of: 1 },
    { runAs: 'trueFalse', got: 0, of: 1 },
  ],
  items: [
    aResultItem(1, {
      runAs: 'multipleChoice',
      prompt: 'Who became the first President?',
      yourAnswer: 'Emilio Aguinaldo',
      correctAnswer: 'Emilio Aguinaldo',
      matchedBy: null,
      explanation: 'He was sworn in at Malolos.',
      sourceExcerpt: 'Emilio Aguinaldo became the first President.',
    }),
    aResultItem(2, { prompt: 'Who wrote Noli Me Tangere?', yourAnswer: 'Mabini', correctAnswer: 'José Rizal', score: 0, matchedBy: null }),
    aResultItem(3, {
      runAs: 'enumeration',
      prompt: 'Name the three branches.',
      yourAnswer: null,
      yourItems: ['Judicial', '', 'Executive'],
      correctAnswer: '',
      correctItems: ['Executive', 'Legislative', 'Judicial'],
      score: 0.67,
      hit: 2,
      total: 3,
      matchedBy: null,
    }),
    aResultItem(4, {
      runAs: 'trueFalse',
      prompt: 'The book was published in 1887.',
      yourAnswer: null,
      correctAnswer: 'True',
      score: 0,
      matchedBy: null,
    }),
  ],
})

function open(result: TestResult = aResult(), language: 'en' | 'tl' = 'en') {
  const api = fakeApi({
    signedIn: true,
    language,
    banks: [aBank(1, 'Philippine History', { hue: 1, readyCount: 4 })],
    replies: { [RESULT]: { status: 200, body: result } },
  })
  return { api, ...renderApp('/results/88') }
}

const main = () => screen.getByRole('main')
const verdict = (name: string) => screen.findByRole('heading', { name, level: 1 })
const rows = () => within(screen.getByRole('region', { name: 'Your answers' })).getAllByRole('listitem')
const confetti = () => screen.queryByTestId('confetti')

/** A running one-question test, whose submit sends this result back. */
async function finishTest(result: TestResult) {
  const running: Test = {
    attemptId: 88,
    bankId: 1,
    shareCode: null,
    bankName: 'Philippine History',
    hue: 1,
    style: 'identification',
    mode: 'exam',
    delivery: 'text',
    startedAt: new Date().toISOString(),
    deadlineAt: null,
    secondsLeft: null,
    items: [{ position: 1, runAs: 'identification', prompt: 'Capital?', choices: null, itemCount: null, language: 'en', check: null }],
    inARow: 0,
  }
  const reply = { status: 200, body: result }
  fakeApi({
    signedIn: true,
    banks: [aBank(1, 'Philippine History', { hue: 1, readyCount: 1 })],
    replies: { 'GET /api/attempts/88/test': { status: 200, body: running }, 'POST /api/attempts/88/submit': reply, [RESULT]: reply },
  })
  const app = renderApp('/test/88')
  await app.user.type(await screen.findByRole('textbox', { name: 'Your answer' }), 'Manila')
  await app.user.click(screen.getByRole('button', { name: 'Submit exam' }))
  await app.user.click(screen.getByRole('button', { name: 'Submit' }))
  await screen.findByRole('heading', { name: 'Your answers' })
  return app
}

describe('A result', () => {
  it('shows the score, the verdict and the chips', async () => {
    setReducedMotion(true)
    open(mixed)
    await verdict('Keep reviewing')

    expect(screen.getByRole('img', { name: 'Score 42%' })).toHaveTextContent('42%')
    expect(main()).toHaveTextContent('Exam results · today')
    expect(main()).toHaveTextContent('1.67 out of 4 · passing mark is 75%')
    expect(main()).toHaveTextContent('1 fully correct')
    expect(main()).toHaveTextContent('06:52 taken')
    expect(main()).not.toHaveTextContent('time ran out')
    expect(main()).not.toHaveTextContent('New best')
  })

  it('counts the ring up to the percent', async () => {
    open()
    await verdict('Excellent!')

    await waitFor(() => expect(screen.getByRole('img', { name: 'Score 100%' })).toHaveTextContent('100%'), { timeout: 3000 })
  })

  it.each([
    [5, true],
    [2, true],
    [1, false],
    [0, false],
    [null, false],
  ])('shows a best run of %s: %s', async (bestRun, shown) => {
    open(aResult({ bestRun }))
    await verdict('Excellent!')

    expect(main().textContent?.includes(`best run ${bestRun} in a row`)).toBe(shown)
    if (!shown) expect(main()).not.toHaveTextContent('best run')
  })

  it('shows the best run in Tagalog', async () => {
    open(aResult({ bestRun: 3 }), 'tl')

    await waitFor(() => expect(main()).toHaveTextContent('pinakamahaba: 3 sunod-sunod'))
  })

  it.each([
    ['excellent', 'Excellent!'],
    ['passed', 'Passed!'],
    ['almost', 'Almost there'],
    ['keepReviewing', 'Keep reviewing'],
  ] as const)('calls %s "%s"', async (given, heading) => {
    open(aResult({ verdict: given }))

    expect(await verdict(heading)).toBeInTheDocument()
  })

  it('says when time ran out, that it is a new best, and how long ago it was', async () => {
    open(aResult({ timedOut: true, isNewBest: true, finishedAt: new Date(Date.now() - 3 * 86_400_000).toISOString() }))
    await verdict('Excellent!')

    expect(main()).toHaveTextContent('1 out of 1 · passing mark is 75% · time ran out')
    expect(main()).toHaveTextContent('New best for this bank')
    expect(main()).toHaveTextContent('Practice results · 3 days ago')
  })

  it('breaks the score down by type', async () => {
    open(mixed)
    await verdict('Keep reviewing')

    const bars = within(screen.getByRole('list', { name: 'Score by question type' })).getAllByRole('listitem')
    expect(bars.map((bar) => bar.textContent)).toEqual([
      'Multiple choice1/1',
      'Identification0/1',
      'Enumeration0.7/1',
      'True or false0/1',
    ])
  })

  it('lists every answer with what was right', async () => {
    open(mixed)
    await verdict('Keep reviewing')
    const [right, wrong, partly, blank] = rows()

    expect(within(right).getByRole('img', { name: 'Correct' })).toBeInTheDocument()
    expect(right).toHaveTextContent('1.Multiple choice')
    expect(right).toHaveTextContent('Your answer Emilio Aguinaldo')
    expect(right).not.toHaveTextContent('Correct Emilio')
    expect(right).toHaveTextContent('He was sworn in at Malolos.')
    expect(right).toHaveTextContent('Emilio Aguinaldo became the first President.')
    expect(within(right).getByText('Emilio Aguinaldo')).not.toHaveClass('line-through')

    expect(within(wrong).getByRole('img', { name: 'Wrong' })).toBeInTheDocument()
    expect(within(wrong).getByText('Mabini')).toHaveClass('line-through')
    expect(wrong).toHaveTextContent('Correct José Rizal')

    expect(within(partly).getByRole('img', { name: 'Partly correct' })).toHaveTextContent('½')
    expect(partly).toHaveTextContent('3.Enumeration2 of 3 items')
    expect(within(partly).getByText('Judicial; Executive')).not.toHaveClass('line-through')
    expect(partly).toHaveTextContent('Correct Executive; Legislative; Judicial')

    expect(blank).toHaveTextContent('Your answer (blank)')
    expect(blank).toHaveTextContent('Correct True')
  })

  it('can show only the mistakes', async () => {
    const { user } = open(mixed)
    await verdict('Keep reviewing')

    await user.click(screen.getByRole('checkbox', { name: 'Show only mistakes' }))

    expect(rows().map((row) => within(row).getByRole('heading').textContent)).toEqual([
      'Who wrote Noli Me Tangere?',
      'Name the three branches.',
      'The book was published in 1887.',
    ])

    await user.click(screen.getByRole('checkbox', { name: 'Show only mistakes' }))
    expect(rows()).toHaveLength(4)
  })

  it('goes back to the bank, or to another test from it', async () => {
    const { user, router } = open()
    await verdict('Excellent!')

    expect(screen.getByRole('link', { name: 'Philippine History' })).toHaveAttribute('href', '/banks/1')
    expect(screen.getByRole('button', { name: 'Back to bank' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Take another test' }))

    expect(router.state.location.pathname + router.state.location.search).toBe('/test/new?bankId=1')
  })

  it.each([
    // A classmate has no bank of their own to go back to. The owner testing their own code goes back to it too.
    ['a classmate', { bankId: null, bankExists: false }],
    ['the owner', { bankId: 1, bankExists: true }],
  ])('goes back to the shared bank, for %s', async (_, bank) => {
    const { user, router } = open(aResult({ ...bank, shareCode: 'K7QX4M2P' }))
    await verdict('Excellent!')

    expect(screen.getByRole('link', { name: 'Philippine History' })).toHaveAttribute('href', '/s/K7QX4M2P')
    expect(screen.queryByRole('button', { name: 'Back to bank' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Take another test' }))
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')

    await router.navigate(-1)
    await user.click(await screen.findByRole('button', { name: 'Back to shared bank' }))
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P')
  })

  it('offers only Results once the bank is gone', async () => {
    const { user, router } = open(aResult({ bankId: null, bankExists: false }))
    await verdict('Excellent!')

    expect(screen.getByRole('link', { name: 'Philippine History' })).toHaveAttribute('href', '/results')
    expect(screen.queryByRole('button', { name: 'Take another test' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Back to bank' })).not.toBeInTheDocument()
    await user.click(within(main()).getByRole('button', { name: 'Results' }))

    expect(router.state.location.pathname).toBe('/results')
  })

  it('is in Tagalog when the app is', async () => {
    open(mixed, 'tl')
    await verdict('Mag-review pa')

    expect(main()).toHaveTextContent('Resulta ng eksamen · ngayon')
    expect(main()).toHaveTextContent('1.67 sa 4 · pasadong marka: 75%')
    expect(main()).toHaveTextContent('Sagot mo (walang sagot)')
    expect(main()).toHaveTextContent('Tama Tama')
  })

  it('is not found when it is someone else’s', async () => {
    fakeApi({ signedIn: true, replies: { [RESULT]: problem(404, 'not_found') } })
    renderApp('/results/88')

    expect(await screen.findByRole('heading', { name: 'We couldn’t find that page.' })).toBeInTheDocument()
  })

  it('sends an unfinished test back to the test', async () => {
    fakeApi({ signedIn: true, replies: { [RESULT]: problem(409, 'not_finished') } })
    const { router } = renderApp('/results/88')

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/88'))
  })

  it('can be tried again when it would not load', async () => {
    const api = fakeApi({ signedIn: true, replies: { [RESULT]: problem(500, 'server_error') } })
    const { user } = renderApp('/results/88')
    const again = await screen.findByRole('button', { name: 'Try again' }, { timeout: 3000 })

    api.replies[RESULT] = { status: 200, body: aResult() }
    await user.click(again)

    expect(await verdict('Excellent!')).toBeInTheDocument()
  })
})

describe('Confetti', () => {
  it('falls on a test just passed, and not when the result is opened again', async () => {
    const { router } = await finishTest(aResult({ percent: 75, verdict: 'passed' }))

    expect(confetti()).toBeInTheDocument()

    await router.navigate('/results')
    await waitFor(() => expect(confetti()).not.toBeInTheDocument())
    await router.navigate('/results/88')
    await verdict('Passed!')
    expect(confetti()).not.toBeInTheDocument()
  })

  it('stays away below the pass mark', async () => {
    await finishTest(aResult({ percent: 74, verdict: 'almost' }))

    expect(confetti()).not.toBeInTheDocument()
  })

  it('stays away under reduced motion', async () => {
    setReducedMotion(true)
    await finishTest(aResult())

    expect(confetti()).not.toBeInTheDocument()
  })

  it('stays away from a result that is only opened', async () => {
    open()
    await verdict('Excellent!')

    expect(confetti()).not.toBeInTheDocument()
  })
})
