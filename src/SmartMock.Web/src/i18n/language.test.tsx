/* The app language across the whole app. */
import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { fakeApi, homeHeading, renderApp } from '../test/app'
import { PHONE_WIDTH, setScreenWidth } from '../test/screen'

const filipinoBrowser = () => vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fil-PH', 'en'])
const languageSwitch = () => screen.getByRole('group', { name: /App language|Wika ng app/ })
const navLinks = () =>
  within(screen.getByRole('navigation', { name: /Main|Pangunahing menu/ }))
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('signed out', () => {
  it('is in Tagalog for a browser set to Filipino', async () => {
    filipinoBrowser()
    fakeApi()
    renderApp('/login')

    expect(await screen.findByRole('heading', { name: 'Maligayang pagbabalik' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Gawing mock exam ang notes mo.' })).toBeInTheDocument()
    expect(within(languageSwitch()).getByRole('button', { name: 'Tagalog' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.lang).toBe('fil')
  })

  it('switches at once, error and all, and keeps the choice in this browser', async () => {
    const api = fakeApi()
    const { user } = renderApp('/login')
    await user.type(await screen.findByLabelText('Email'), 'ana')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    await user.click(within(languageSwitch()).getByRole('button', { name: 'Tagalog' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Maglagay ng wastong email address.')
    expect(screen.getByRole('button', { name: 'Mag-log in' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveValue('ana')
    expect(localStorage.getItem('smartmock.language')).toBe('tl')
    expect(api.calls.some((c) => c.path === '/api/me/preferences')).toBe(false)
  })

  it('has the switch on the phone start page, and the panel follows it', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi()
    const { user } = renderApp('/')
    await screen.findByRole('button', { name: 'Log in or sign up' })

    await user.click(within(languageSwitch()).getByRole('button', { name: 'Tagalog' }))
    await user.click(screen.getByRole('button', { name: 'Mag-log in o mag-sign up' }))

    expect(screen.getByRole('dialog', { name: 'Maligayang pagbabalik' })).toBeInTheDocument()
  })

  it('has the switch on the not-found page', async () => {
    fakeApi()
    const { user } = renderApp('/nope')
    await screen.findByRole('heading', { name: 'We couldn’t find that page.' })

    await user.click(within(languageSwitch()).getByRole('button', { name: 'Tagalog' }))

    expect(screen.getByRole('heading', { name: 'Hindi namin mahanap ang pahinang iyon.' })).toBeInTheDocument()
  })
})

describe('after logging in', () => {
  it('the account’s language wins, and logging out goes back to this browser’s', async () => {
    filipinoBrowser()
    fakeApi({ language: 'en' })
    const { user } = renderApp('/login')

    await user.type(await screen.findByLabelText('Email'), 'ana@example.com')
    await user.type(screen.getByLabelText('Password'), 'password1')
    await user.click(screen.getByRole('button', { name: 'Mag-log in' }))

    expect(await screen.findByRole('heading', { name: homeHeading })).toBeInTheDocument()
    expect(navLinks()).toEqual(['Home', 'Banks', 'Results'])
    expect(document.documentElement.lang).toBe('en')

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Maligayang pagbabalik' })).toBeInTheDocument()
  })

  it('is in Tagalog on a new browser when the account says so', async () => {
    fakeApi({ signedIn: true, language: 'tl' })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: homeHeading })).toBeInTheDocument()
    await waitFor(() => expect(document.documentElement.lang).toBe('fil'))
    expect(navLinks()).toEqual(['Simula', 'Mga Bangko', 'Mga Resulta'])
    expect(screen.queryByRole('group', { name: 'Wika ng app' })).not.toBeInTheDocument()
  })
})
