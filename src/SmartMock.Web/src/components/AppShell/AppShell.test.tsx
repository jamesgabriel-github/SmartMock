import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getJson } from '../../api/client'
import { fakeApi, homeHeading, problem, renderApp } from '../../test/app'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'

const mainNav = () => screen.getByRole('navigation', { name: 'Main' })
const accountButton = () => screen.getByRole('button', { name: 'Account menu' })

describe('the app shell', () => {
  it('has Home, Banks and Results, with the current page marked', async () => {
    fakeApi({ signedIn: true })
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: homeHeading })

    expect(within(mainNav()).getAllByRole('link').map((l) => l.textContent)).toEqual(['Home', 'Banks', 'Results'])
    expect(within(mainNav()).getByRole('link', { name: 'Home' })).toHaveAttribute('aria-current', 'page')

    await user.click(within(mainNav()).getByRole('link', { name: 'Banks' }))

    expect(await screen.findByRole('heading', { name: 'Question banks' })).toBeInTheDocument()
    expect(within(mainNav()).getByRole('link', { name: 'Banks' })).toHaveAttribute('aria-current', 'page')
    expect(within(mainNav()).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('has a tab bar with an Account tab on phones, and one navigation only', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi({ signedIn: true })
    renderApp('/results')
    await screen.findByRole('heading', { name: 'Results' })

    expect(screen.getAllByRole('navigation', { name: 'Main' })).toHaveLength(1)
    expect(mainNav()).toHaveAttribute('data-tabbar')
    expect(within(mainNav()).getByText('Account')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Account menu' })).toHaveLength(1)
  })

  it('shows who is signed in, and closes on Escape or a click outside', async () => {
    fakeApi({ signedIn: true })
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: homeHeading })

    await user.click(accountButton())
    expect(screen.getByText('Ana Reyes')).toBeInTheDocument()
    expect(screen.getByText('ana@example.com')).toBeInTheDocument()
    expect(screen.getByText('Age 18')).toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument()
    expect(accountButton()).toHaveFocus()

    await user.click(accountButton())
    await user.click(screen.getByRole('heading', { name: homeHeading }))
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument()
  })

  it('logs out to the log in page', async () => {
    const api = fakeApi({ signedIn: true })
    const { user, router } = renderApp('/banks')
    await screen.findByRole('heading', { name: 'Question banks' })

    await user.click(accountButton())
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
    expect(router.state.location.search).toBe('')
    expect(api.calls.some((c) => c.path === '/api/auth/logout')).toBe(true)
  })

  it('shows the start page with the panel closed after logging out on a phone', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi({ signedIn: true })
    const { user } = renderApp('/banks')
    await screen.findByRole('heading', { name: 'Question banks' })

    await user.click(accountButton())
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('button', { name: 'Log in or sign up' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('stays signed in and says so when logging out fails', async () => {
    fakeApi({ signedIn: true, replies: { 'POST /api/auth/logout': problem(500, 'server_error') } })
    const { user } = renderApp('/')
    await screen.findByRole('heading', { name: homeHeading })

    await user.click(accountButton())
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: homeHeading })).toBeInTheDocument()
  })

  it('sends a session that ran out to log in, and back afterwards', async () => {
    const api = fakeApi({ signedIn: true })
    const { user, router } = renderApp('/results')
    await screen.findByRole('heading', { name: 'Results' })

    api.signedIn = false
    await getJson('/api/me').catch(() => {})

    await screen.findByRole('heading', { name: 'Welcome back' })
    expect(router.state.location.search).toBe('?next=%2Fresults')

    await user.type(screen.getByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/results'))
  })

  it('shows a not-found page for an unknown address', async () => {
    fakeApi({ signedIn: true })
    const { user, router } = renderApp('/nope')

    await user.click(await screen.findByRole('button', { name: 'Go to Home' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('lets someone retry when the API cannot be reached', async () => {
    const api = fakeApi({ signedIn: true, replies: { 'GET /api/me': problem(500, 'server_error') } })
    const { user } = renderApp('/')

    const retry = await screen.findByRole('button', { name: 'Try again' })
    delete api.replies['GET /api/me']
    await user.click(retry)

    expect(await screen.findByRole('heading', { name: homeHeading })).toBeInTheDocument()
  })
})
