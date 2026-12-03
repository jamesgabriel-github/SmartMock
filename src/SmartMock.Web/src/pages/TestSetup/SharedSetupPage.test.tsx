import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, problem, renderApp } from '../../test/app'
import { aPreview } from '../../test/shares'
import { installSpeech } from '../../test/speech'

const PREVIEW = 'GET /api/shared/K7QX4M2P'
const START = 'POST /api/shared/K7QX4M2P/tests'

const ok = (body: unknown) => ({ status: 200, body })

type Replies = NonNullable<Parameters<typeof fakeApi>[0]>['replies']

function open(replies: Replies = {}) {
  const api = fakeApi({ signedIn: true, replies: { [PREVIEW]: ok(aPreview()), ...replies } })
  return { api, ...renderApp('/s/K7QX4M2P/test/new') }
}

const heading = (name: string) => screen.findByRole('heading', { name, level: 1 })
const start = () => screen.getByRole('button', { name: /^Start / })
const posted = (api: ReturnType<typeof fakeApi>) => api.calls.filter((c) => `${c.method} ${c.path}` === START)

describe('setting up a test from a shared bank', () => {
  it('shows the Ready questions only, with no Bank list or scores', async () => {
    open()
    await heading('Philippine History')

    const main = screen.getByRole('main')
    expect(main).toHaveTextContent('3 ready questions')
    expect(main).not.toHaveTextContent('no tests yet')
    expect(screen.queryByLabelText('Bank')).not.toBeInTheDocument()
    expect(main).toHaveTextContent('1 question without 3 wrong options will run as identification.')
    expect(screen.getByLabelText('Number of questions (max 3)')).toHaveValue(3)
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/s/K7QX4M2P')
  })

  it('starts the test with the settings chosen, and opens it', async () => {
    const { api, user, router } = open({ [START]: { status: 201, body: { attemptId: 88 } } })
    await heading('Philippine History')

    await user.click(screen.getByRole('button', { name: /^Exam/ }))
    await user.selectOptions(screen.getByLabelText('Timer'), '10')
    await user.click(screen.getByRole('checkbox', { name: 'Shuffle questions' }))
    // A double tap, both before any answer.
    fireEvent.click(start())
    fireEvent.click(start())

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/88'))
    expect(posted(api).map((c) => c.body)).toEqual([
      { style: 'multipleChoice', mode: 'exam', count: 3, shuffle: false, timerMinutes: 10, delivery: 'text' },
    ])
  })

  it('can be taken by voice when signed in', async () => {
    installSpeech()
    const { api, user, router } = open({ [START]: { status: 201, body: { attemptId: 88 } } })
    await heading('Philippine History')

    await user.click(screen.getByRole('button', { name: 'Voice' }))
    await user.click(start())

    await waitFor(() => expect(router.state.location.pathname).toBe('/test/88'))
    expect(posted(api).map((c) => c.body)).toEqual([expect.objectContaining({ delivery: 'voice' })])
  })

  it('goes to log in when voice is refused because the session has ended', async () => {
    installSpeech()
    const { api, user, router } = open({ [START]: problem(400, 'voice_needs_account') })
    await heading('Philippine History')

    await user.click(screen.getByRole('button', { name: 'Voice' }))
    api.signedIn = false
    await user.click(start())

    await waitFor(() => expect(router.state.location.pathname).toBe('/login'))
    expect(router.state.location.search).toBe('?next=%2Fs%2FK7QX4M2P%2Ftest%2Fnew')
  })

  it('has nothing to set up with no Ready questions', async () => {
    open({ [PREVIEW]: ok(aPreview({ questions: [] })) })
    await heading('Philippine History')

    expect(screen.getByRole('main')).toHaveTextContent('0 ready questions')
    expect(screen.getByRole('main')).toHaveTextContent('This bank has no Ready questions yet.')
    expect(screen.queryByRole('button', { name: /^Start / })).not.toBeInTheDocument()
  })

  it('says how many the bank has now when it has shrunk', async () => {
    const { api, user } = open({
      [START]: problem(400, 'validation_failed', { count: ['count_invalid'] }),
    })
    await heading('Philippine History')

    api.replies[PREVIEW] = ok(aPreview({ questions: aPreview().questions.slice(0, 2) }))
    await user.click(start())

    expect(await screen.findByText('Pick between 1 and 2 questions.')).toBeInTheDocument()
    expect(screen.getByLabelText('Number of questions (max 2)')).toHaveValue(2)
  })

  it.each([
    ['dead', problem(404, 'share_not_found'), 'This code doesn’t work.'],
    [
      'blocked',
      { ...problem(429, 'share_tries_used'), headers: { 'Retry-After': '600' } },
      'Too many codes didn’t work.',
    ],
  ])('changes the page when the code is found %s on starting', async (_, reply, title) => {
    const { api, user, router } = open({ [START]: reply })
    await heading('Philippine History')

    await user.click(start())

    expect(await heading(title)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/s/K7QX4M2P/test/new')
    expect(api.calls.filter((c) => c.path.startsWith('/api/shared/'))).toHaveLength(2)
  })
})
