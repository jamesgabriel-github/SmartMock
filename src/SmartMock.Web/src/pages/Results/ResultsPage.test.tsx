import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aBank, aQuestion } from '../../test/banks'
import { aPage, aResult, aRow } from '../../test/results'

const history = aBank(1, 'Philippine History', { hue: 1 })
const biology = aBank(2, 'Biology', { hue: 2 })
const empty = aBank(3, 'Empty')
const questions = [aQuestion(100, 1), aQuestion(200, 2), aQuestion(300, 3, { status: 'draft' })]

const setup = (replies: NonNullable<Parameters<typeof fakeApi>[0]>['replies'] = {}, more: Parameters<typeof fakeApi>[0] = {}) => {
  const api = fakeApi({ signedIn: true, banks: [history, biology, empty], questions, replies, ...more })
  return { api, ...renderApp('/results') }
}

/** The history rows, once they're in. */
async function rows() {
  const list = await within(await screen.findByRole('main')).findByRole('list')
  return within(list).getAllByRole('link')
}

const startButton = () => screen.findByRole('button', { name: 'Start a test' })
const showMore = () => screen.getByRole('button', { name: 'Show more' })
const many = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => aRow(from - i, { bankName: `Test ${from - i}` }))

/** 3:42 PM in Manila, this many days ago. */
function afternoon(daysBack: number) {
  const manilaDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(Date.now() - daysBack * 86_400_000)
  return new Date(`${manilaDay}T15:42:00+08:00`).toISOString()
}

describe('Results', () => {
  it('lists the finished tests, newest first', async () => {
    setup({
      'GET /api/attempts': aPage([
        aRow(12, { finishedAt: afternoon(0) }),
        aRow(11, { bankName: 'Biology', mode: 'exam', questionCount: 1, percent: 40, passed: false, finishedAt: afternoon(1) }),
        aRow(10, { percent: 75, finishedAt: afternoon(3) }),
      ]),
    })

    const [first, second, third] = await rows()

    expect(screen.getByRole('heading', { name: 'Results', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveTextContent('Every test you’ve taken, newest first.')
    expect(first).toHaveTextContent('Philippine History')
    expect(first).toHaveTextContent(/Practice · 10 questions · today, 3:42\sPM/)
    expect(first).toHaveTextContent('Passed')
    expect(within(first).getByRole('img', { name: 'Score 80%' })).toBeInTheDocument()
    expect(first).toHaveAttribute('href', '/results/12')
    expect(first).toHaveClass('hue-1')
    expect(second).toHaveTextContent(/Exam · 1 question · yesterday, 3:42\sPM/)
    expect(second).toHaveTextContent('Review')
    expect(third).toHaveTextContent(/3 days ago, 3:42\sPM/)
    expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument()
  })

  it('speaks Tagalog', async () => {
    setup({ 'GET /api/attempts': aPage([aRow(12, { passed: false }), aRow(11)], 11) }, { language: 'tl' })

    const [first, second] = await rows()

    expect(screen.getByRole('main')).toHaveTextContent('Lahat ng pagsusulit na nakuha mo, pinakabago muna.')
    expect(first).toHaveTextContent('Pagsasanay · 10 tanong · ngayon,')
    expect(first).toHaveTextContent('I-review')
    expect(second).toHaveTextContent('Pasado')
    expect(screen.getByRole('button', { name: 'Magpakita pa' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Magsimula ng pagsusulit' })).toBeInTheDocument()
  })

  it('opens a result', async () => {
    const { user, router } = setup({
      'GET /api/attempts': aPage([aRow(88)]),
      'GET /api/attempts/88': { status: 200, body: aResult() },
    })

    await user.click((await rows())[0])

    await waitFor(() => expect(router.state.location.pathname).toBe('/results/88'))
  })

  it('shows 20 more at a time, until there are no more', async () => {
    const { api, user } = setup({
      'GET /api/attempts': aPage(many(50, 20), 31),
      'GET /api/attempts?before=31': aPage(many(30, 20), 11),
      'GET /api/attempts?before=11': aPage(many(10, 2)),
    })
    expect(await rows()).toHaveLength(20)

    await user.click(showMore())
    await waitFor(async () => expect(await rows()).toHaveLength(40))
    // There's more, so the button stays and keeps the focus.
    expect(showMore()).toHaveFocus()

    await user.click(showMore())

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Show more' })).not.toBeInTheDocument())
    const all = await rows()
    expect(all).toHaveLength(42)
    expect(all[40]).toHaveTextContent('Test 10')
    await waitFor(() => expect(all[40]).toHaveFocus())
    expect(api.calls.filter((c) => c.path.startsWith('/api/attempts')).map((c) => c.path)).toEqual([
      '/api/attempts',
      '/api/attempts?before=31',
      '/api/attempts?before=11',
    ])
  })

  it('keeps the list and says so when more won’t load', async () => {
    const { api, user } = setup({
      'GET /api/attempts': aPage(many(50, 20), 31),
      'GET /api/attempts?before=31': problem(400, 'validation_failed'),
    })
    await rows()

    await user.click(showMore())

    expect(await screen.findByRole('status')).toHaveTextContent('Something went wrong')
    expect(await rows()).toHaveLength(20)

    api.replies['GET /api/attempts?before=31'] = aPage(many(30, 1))
    await user.click(showMore())
    await waitFor(async () => expect(await rows()).toHaveLength(21))
  })

  it('says when there are no tests yet', async () => {
    setup()

    expect(await screen.findByText('No tests taken yet. Your results will show up here.')).toBeInTheDocument()
    expect(await startButton()).toBeInTheDocument()
  })

  it('offers to try again when the list won’t load', async () => {
    const { api, user } = setup({ 'GET /api/attempts': problem(400, 'server_error') })
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Try again.')

    api.replies['GET /api/attempts'] = aPage([aRow(12)])
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await rows()).toHaveLength(1)
  })
})

describe('Start a test, from Results', () => {
  const latest = (bankId: number | null) => ({
    'GET /api/attempts?limit=1': aPage([aRow(88)]),
    'GET /api/attempts/88': { status: 200, body: aResult({ bankId, bankExists: bankId !== null }) },
  })

  async function start(replies: Parameters<typeof setup>[0], more?: Parameters<typeof fakeApi>[0]) {
    const app = setup(replies, more)
    await app.user.click(await startButton())
    await screen.findByText('Set up a test')
    return app
  }

  const at = (router: ReturnType<typeof renderApp>['router']) =>
    router.state.location.pathname + router.state.location.search

  it('opens setup for the bank of the latest test', async () => {
    const { router } = await start(latest(2))

    expect(at(router)).toBe('/test/new?bankId=2')
    expect(await screen.findByRole('heading', { name: 'Biology', level: 1 })).toBeInTheDocument()
  })

  it.each([
    ['there are no tests yet', { 'GET /api/attempts?limit=1': aPage([]) }],
    ['that bank is gone', latest(null)],
    ['that bank has no Ready questions now', latest(3)],
    ['asking fails', { 'GET /api/attempts?limit=1': problem(400, 'server_error') }],
  ])('leaves the choice to setup when %s', async (_, replies) => {
    const { router } = await start(replies)

    expect(at(router)).toBe('/test/new')
    expect(await screen.findByRole('heading', { name: 'Philippine History', level: 1 })).toBeInTheDocument()
  })

  it('shows setup’s own message when no bank has Ready questions', async () => {
    await start({}, { banks: [empty] })

    expect(await screen.findByText('No bank has Ready questions yet. Mark some questions Ready first.')).toBeInTheDocument()
  })

  it('doesn’t pull the student back after they’ve gone elsewhere', async () => {
    const { api, user, router } = setup(latest(2))
    await startButton()
    let answer = () => {}
    const held = new Promise<void>((resolve) => {
      answer = resolve
    })
    const real = window.fetch
    window.fetch = async (input, init) => {
      if (input === '/api/attempts?limit=1') await held
      return real(input, init)
    }

    await user.click(await startButton())
    await router.navigate('/preferences')
    await screen.findByRole('heading', { name: 'Preferences', level: 1 })
    answer()
    await waitFor(() => expect(api.calls.some((c) => c.path === '/api/attempts/88')).toBe(true))
    // Anything it still meant to do has had its turn.
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(at(router)).toBe('/preferences')
  })
})
