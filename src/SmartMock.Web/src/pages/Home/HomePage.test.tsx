import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Test } from '../../api/attempts'
import type { BankSummary } from '../../api/banks'
import type { LastAttempt, Progress } from '../../api/progress'
import { fakeApi, homeHeading, problem, renderApp } from '../../test/app'
import { aBank } from '../../test/banks'
import { aProgress, aWeek } from '../../test/progress'
import { aPage, aResult, aRow } from '../../test/results'

const history = aBank(1, 'Philippine History', { hue: 1, readyCount: 14, draftCount: 2, bestPercent: 90 })
const biology = aBank(2, 'Biology', { hue: 2, readyCount: 4 })

const aLast = (more: Partial<LastAttempt> = {}): LastAttempt => ({
  attemptId: 88,
  bankId: 1,
  bankName: 'Philippine History',
  hue: 1,
  finishedAt: new Date().toISOString(),
  percent: 70,
  ...more,
})

const ok = (body: unknown) => ({ status: 200, body })

type Options = {
  progress?: Partial<Progress>
  /** Newest first, as the API lists them. */
  banks?: BankSummary[]
  replies?: NonNullable<Parameters<typeof fakeApi>[0]>['replies']
  language?: 'en' | 'tl'
}

async function open({ progress = {}, banks = [biology, history], replies = {}, language = 'en' }: Options = {}) {
  const api = fakeApi({
    signedIn: true,
    language,
    replies: { 'GET /api/banks': ok(banks), 'GET /api/me/progress': ok(aProgress(progress)), ...replies },
  })
  const app = renderApp('/')
  await screen.findByRole('heading', { name: homeHeading })
  return { api, ...app }
}

const main = () => screen.getByRole('main')
const button = (name: string | RegExp) => within(main()).getByRole('button', { name })
const region = (name: string) => screen.getByRole('region', { name })
const startButton = () => button(/^Start a test/)
/** One of the four tiles, found by what it says. */
const tile = (label: string) => within(main()).getByText(label).closest('li')!
const sent = (api: ReturnType<typeof fakeApi>, key: string) =>
  api.calls.filter((c) => `${c.method} ${c.path}` === key).map((c) => c.body)

afterEach(() => void vi.useRealTimers())

describe('Home’s greeting', () => {
  it.each([
    // The clock is in UTC, eight hours behind Manila.
    ['2026-11-30T16:00:00Z', 'Magandang umaga, Ana.'],
    ['2026-12-01T03:59:00Z', 'Magandang umaga, Ana.'],
    ['2026-12-01T04:00:00Z', 'Magandang hapon, Ana.'],
    ['2026-12-01T09:59:00Z', 'Magandang hapon, Ana.'],
    ['2026-12-01T10:00:00Z', 'Magandang gabi, Ana.'],
    ['2026-12-01T15:59:00Z', 'Magandang gabi, Ana.'],
  ])('follows the time in Manila: at %s, "%s"', async (now, greeting) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(now))

    await open()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(greeting)
  })

  it('shows the day the progress is for, in full', async () => {
    await open({ progress: { today: '2026-12-01' } })

    expect(main()).toHaveTextContent('Tuesday, December 1')
  })

  it.each([
    [{ days: 0, studiedToday: false }, 'Take a quick test to start a streak.'],
    [{ days: 3, studiedToday: false }, 'Take one test today to make it a 4-day streak.'],
    [{ days: 4, studiedToday: true }, 'You’ve studied today. Keep the streak alive tomorrow.'],
  ])('says where the streak stands: %o', async (streak, line) => {
    await open({ progress: { streak } })

    expect(main()).toHaveTextContent(line)
    const flame = tile('day streak').firstElementChild!
    expect(flame).toHaveTextContent(`${streak.days} day streak`)
    expect(flame.hasAttribute('data-lit')).toBe(streak.studiedToday)
    // The play icon pulses only while there's no test today.
    expect(startButton().querySelector('[data-nudge]') !== null).toBe(!streak.studiedToday)
  })
})

describe('Home’s Start a test', () => {
  it('opens setup for the bank of the latest test', async () => {
    const { user, router } = await open({
      replies: {
        'GET /api/attempts?limit=1': aPage([aRow(88)]),
        'GET /api/attempts/88': ok(aResult({ bankId: 1 })),
      },
    })
    expect(startButton()).toHaveTextContent('Pick a bank, Practice or Exam, and how many questions')

    await user.click(startButton())

    await screen.findByRole('heading', { name: 'Philippine History', level: 1 })
    expect(router.state.location.search).toBe('?bankId=1')
  })

  it('goes to the banks while none has Ready questions', async () => {
    const { user, router } = await open({ banks: [aBank(3, 'Chemistry', { draftCount: 5 })] })
    expect(startButton()).toHaveTextContent('First add a few Ready questions to a bank')
    expect(startButton().querySelector('[data-nudge]')).toBeNull()

    await user.click(startButton())

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks'))
  })
})

describe('Home’s tiles', () => {
  it('start empty', async () => {
    await open({ banks: [] })

    expect(tile('day streak')).toHaveTextContent('0 day streak')
    expect(tile('questions answered in the last 7 days')).toHaveTextContent('0 questions')
    expect(tile('average of your last 5 tests')).toHaveTextContent('– average')
    expect(button('0 drafts to review')).toBeDisabled()
  })

  it('show the numbers', async () => {
    await open({ progress: { answeredLast7Days: 34, recentAverage: { percent: 82, tests: 3 } } })

    expect(tile('questions answered in the last 7 days')).toHaveTextContent('34 questions')
    expect(tile('average of your last 3 tests')).toHaveTextContent('82% average')
    expect(button('2 drafts waiting for review →')).toBeEnabled()
  })

  it('count one as one', async () => {
    await open({
      progress: { answeredLast7Days: 1, recentAverage: { percent: 100, tests: 1 } },
      banks: [aBank(1, 'Philippine History', { readyCount: 1, draftCount: 1 })],
    })

    expect(tile('question answered in the last 7 days')).toHaveTextContent('1 question')
    expect(tile('average of your last test')).toHaveTextContent('100% average')
    expect(button('1 draft waiting for review →')).toBeEnabled()
  })

  it('open the first bank with drafts, filtered to them', async () => {
    const banks = [biology, history, aBank(3, 'Chemistry', { draftCount: 4 })]
    const { user, router } = await open({ banks })

    await user.click(button('6 drafts waiting for review →'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks/1'))
    expect(router.state.location.search).toBe('?filter=draft')
  })
})

describe('Pick up where you left off', () => {
  it('offers the bank of the latest test', async () => {
    await open({ progress: { lastAttempt: aLast() } })

    const card = screen.getByRole('heading', { name: 'Philippine History', level: 2 }).closest('section')!
    expect(card).toHaveClass('hue-1')
    expect(card).toHaveTextContent('Pick up where you left off')
    expect(card).toHaveTextContent('Last test today: 70%. Best so far: 90%.')
  })

  it.each([
    ['there are no tests yet', null],
    ['that bank is gone', aLast({ bankId: null })],
    ['that bank has no Ready questions now', aLast({ bankId: 3 })],
  ])('offers the newest bank with Ready questions when %s', async (_, lastAttempt) => {
    await open({ progress: { lastAttempt }, banks: [aBank(3, 'Chemistry'), biology, history] })

    const card = screen.getByRole('heading', { name: 'Biology', level: 2 }).closest('section')!
    expect(card).toHaveClass('hue-2')
    expect(card).toHaveTextContent('Start here')
    expect(card).toHaveTextContent('4 questions ready.')
    expect(card).not.toHaveTextContent('Last test')
  })

  it('counts one Ready question as one', async () => {
    await open({ banks: [aBank(2, 'Biology', { readyCount: 1 })] })

    expect(main()).toHaveTextContent('1 question ready.')
  })

  it('says to make a bank when nothing can be tested', async () => {
    const { user, router } = await open({ banks: [] })

    expect(screen.getByRole('heading', { name: 'Make your first bank' })).toBeInTheDocument()
    expect(main()).toHaveTextContent('Write a few questions or paste your notes, and SmartMock drafts them for you.')
    expect(within(main()).queryByRole('button', { name: /Quick practice/ })).not.toBeInTheDocument()
    await user.click(button('Go to banks'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks'))
  })

  it.each([
    [14, 10],
    [4, 4],
  ])('starts a quick practice straight away: from %i Ready questions, %i', async (readyCount, count) => {
    const started = { attemptId: 91 } as Test
    const { api, user, router } = await open({
      progress: { lastAttempt: aLast() },
      banks: [{ ...history, readyCount }],
      replies: { 'POST /api/attempts': ok(started) },
    })

    await user.click(button('Quick practice · up to 10'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/91'))
    expect(sent(api, 'POST /api/attempts')).toEqual([
      { bankId: 1, style: 'multipleChoice', mode: 'practice', count, shuffle: true, timerMinutes: null, delivery: 'text' },
    ])
  })

  it('stays on Home and says why when a quick practice is refused', async () => {
    const { user, router } = await open({
      replies: { 'POST /api/attempts': problem(400, 'validation_failed', { count: ['count_invalid'] }) },
    })

    await user.click(button('Quick practice · up to 10'))

    expect(await screen.findByText('Pick between 1 and 4 questions.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
  })

  it('opens setup for that bank', async () => {
    const { user, router } = await open({ progress: { lastAttempt: aLast() } })

    await user.click(button('Choose settings'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/new'))
    expect(router.state.location.search).toBe('?bankId=1')
  })
})

describe('The last 7 days', () => {
  const days = () => within(region('Last 7 days')).getAllByRole('listitem')
  const height = (day: HTMLElement) => within(day).queryByTestId('bar')?.style.height

  it('has a column for each day, oldest first, ending today', async () => {
    // 1 December 2026 is a Tuesday.
    await open({ progress: { today: '2026-12-01', last7Days: aWeek('2026-12-01', [0, 5, 0, 0, 0, 0, 2]), answeredLast7Days: 7 } })

    expect(region('Last 7 days')).toHaveTextContent('7 answered')
    expect(days().map((day) => day.querySelector('.sr-only')!.textContent)).toEqual([
      'Wed: 0 answered',
      'Thu: 5 answered',
      'Fri: 0 answered',
      'Sat: 0 answered',
      'Sun: 0 answered',
      'Mon: 0 answered',
      'Today: 2 answered',
    ])
    // A day with nothing has neither a number nor a bar.
    expect(days()[0].querySelectorAll('[aria-hidden]')[0]).toHaveTextContent(/^$/)
    // Against 10 while no day has more.
    expect(days().map(height)).toEqual([undefined, '50%', undefined, undefined, undefined, undefined, '20%'])
  })

  it('measures against the busiest day, and keeps a small day in sight', async () => {
    await open({ progress: { today: '2026-12-01', last7Days: aWeek('2026-12-01', [1, 40, 0, 0, 0, 0, 20]) } })

    expect(days().map(height)).toEqual(['6%', '100%', undefined, undefined, undefined, undefined, '50%'])
  })
})

describe('Your banks', () => {
  const cards = () => within(region('Your banks')).queryAllByRole('link')

  it('shows the six newest, each with its best score', async () => {
    const banks = Array.from({ length: 8 }, (_, i) => aBank(8 - i, `Bank ${8 - i}`, { hue: i % 5, readyCount: i }))
    banks[0].bestPercent = 80
    const { user, router } = await open({ banks })

    expect(cards()).toHaveLength(6)
    expect(cards()[0]).toHaveAttribute('href', '/banks/8')
    expect(cards()[0]).toHaveClass('hue-0')
    expect(within(cards()[0]).getByRole('img', { name: 'Best score 80%' })).toBeInTheDocument()
    expect(cards()[1]).toHaveTextContent('Bank 7 1 ready')
    expect(within(cards()[1]).getByRole('img', { name: 'No tests yet' })).toBeInTheDocument()

    await user.click(button('Manage banks'))

    await waitFor(() => expect(router.state.location.pathname).toBe('/banks'))
  })

  it('keeps its heading with no banks', async () => {
    await open({ banks: [] })

    expect(screen.getByRole('heading', { name: 'Your banks' })).toBeInTheDocument()
    expect(button('Manage banks')).toBeInTheDocument()
    expect(cards()).toHaveLength(0)
  })
})

describe('Home', () => {
  it('is in Tagalog, with the same greeting', async () => {
    await open({
      language: 'tl',
      progress: {
        today: '2026-12-01',
        last7Days: aWeek('2026-12-01'),
        streak: { days: 2, studiedToday: false },
        lastAttempt: aLast(),
      },
    })

    await waitFor(() => expect(main()).toHaveTextContent('Martes, Disyembre 1'))
    expect(main()).toHaveTextContent('Kumuha ng isang pagsusulit ngayon para maging 3 araw na sunod-sunod.')
    expect(main()).toHaveTextContent('Huling pagsusulit ngayon: 70%. Pinakamataas: 90%.')
    expect(button('Mabilis na pagsasanay · hanggang 10')).toBeInTheDocument()
    expect(region('Huling 7 araw')).toHaveTextContent('Ngayon')
    expect(region('Mga bangko mo')).toHaveTextContent('14 handa')
  })

  it('offers to try again when the progress won’t load', async () => {
    const api = fakeApi({ signedIn: true, replies: { 'GET /api/me/progress': problem(500, 'server_error') } })
    const { user } = renderApp('/')
    // It's asked once more before giving up.
    const retry = await screen.findByRole('button', { name: 'Try again' }, { timeout: 4000 })

    delete api.replies['GET /api/me/progress']
    await user.click(retry)

    expect(await screen.findByRole('heading', { name: homeHeading })).toBeInTheDocument()
  })
})
