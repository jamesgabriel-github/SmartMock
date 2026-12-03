import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, homeHeading, problem, renderApp } from '../../test/app'
import { PHONE_WIDTH, setScreenWidth } from '../../test/screen'

const header = () => screen.getByRole('banner')
const mainNav = () => screen.getByRole('navigation', { name: /Main|Pangunahing menu/ })
const navLinks = () =>
  within(mainNav())
    .getAllByRole('link')
    .map((link) => link.textContent)
const english = () => screen.getByRole('radio', { name: /English/ })
const tagalog = () => screen.getByRole('radio', { name: /Tagalog/ })

describe('Preferences', () => {
  it('opens from the account menu, which shows the current language', async () => {
    fakeApi({ signedIn: true })
    const { user, router } = renderApp('/')
    await screen.findByRole('heading', { name: homeHeading })

    await user.click(screen.getByRole('button', { name: 'Account menu' }))
    await user.click(screen.getByRole('link', { name: /Preferences\s*English/ }))

    expect(await screen.findByRole('heading', { name: 'Preferences' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/preferences')
    expect(screen.queryByRole('link', { name: /Preferences/ })).not.toBeInTheDocument()
    expect(english()).toBeChecked()
    expect(tagalog()).not.toBeChecked()
  })

  it('writes each language card in its own language', async () => {
    fakeApi({ signedIn: true })
    renderApp('/preferences')
    await screen.findByRole('heading', { name: 'Preferences' })

    const card = tagalog().closest('label')!

    expect(card).toHaveAttribute('lang', 'fil')
    expect(card).toHaveTextContent('Mga button, menu at mensahe sa Tagalog')
    expect(english().closest('label')).toHaveTextContent('Buttons, menus and messages in English')
  })

  it('shows the header in Tagalog after switching, without a reload', async () => {
    const api = fakeApi({ signedIn: true })
    const { user, router } = renderApp('/preferences')
    await screen.findByRole('heading', { name: 'Preferences' })
    const before = header()

    await user.click(tagalog())

    expect(await screen.findByRole('heading', { name: 'Mga Kagustuhan' })).toBeInTheDocument()
    expect(navLinks()).toEqual(['Simula', 'Mga Bangko', 'Mga Resulta'])
    expect(header()).toBe(before)
    expect(router.state.location.pathname).toBe('/preferences')
    expect(screen.getByText('Na-save. Tagalog na ang wika ng app.')).toBeInTheDocument()
    expect(tagalog()).toBeChecked()
    expect(document.documentElement.lang).toBe('fil')
    const put = api.calls.find((c) => c.method === 'PUT')
    expect(put).toMatchObject({ path: '/api/me/preferences', body: { language: 'tl' } })
    expect(put?.headers['X-XSRF-TOKEN']).toBeTruthy()
    // The signed-out choice is the switch's job only.
    expect(localStorage.getItem('smartmock.language')).toBeNull()

    await user.click(english())

    expect(await screen.findByText('Saved. The app is now in English.')).toBeInTheDocument()
    expect(navLinks()).toEqual(['Home', 'Banks', 'Results'])
  })

  it('changes the tab bar on phones, with the Account tab marked', async () => {
    setScreenWidth(PHONE_WIDTH)
    fakeApi({ signedIn: true })
    const { user } = renderApp('/preferences')
    await screen.findByRole('heading', { name: 'Preferences' })

    await user.click(tagalog())

    await screen.findByRole('heading', { name: 'Mga Kagustuhan' })
    expect(mainNav()).toHaveAttribute('data-tabbar')
    expect(navLinks()).toEqual(['Simula', 'Mga Bangko', 'Mga Resulta'])
    const account = within(mainNav()).getByRole('button', { name: 'Menu ng account' })
    expect(account).toHaveClass('text-ink')
  })

  it('stays as it was and says so when saving fails', async () => {
    fakeApi({ signedIn: true, replies: { 'PUT /api/me/preferences': problem(500, 'server_error') } })
    const { user } = renderApp('/preferences')
    await screen.findByRole('heading', { name: 'Preferences' })

    await user.click(tagalog())

    expect(await screen.findByText('Something went wrong. Try again.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Preferences' })).toBeInTheDocument()
    expect(english()).toBeChecked()
  })

  it('shows a language changed on another device', async () => {
    fakeApi({ signedIn: true, replies: { 'GET /api/me/preferences': { status: 200, body: { language: 'tl' } } } })
    renderApp('/preferences')

    expect(await screen.findByRole('heading', { name: 'Mga Kagustuhan' })).toBeInTheDocument()
    await waitFor(() => expect(tagalog()).toBeChecked())
  })

  it('needs a signed-in user', async () => {
    fakeApi()
    const { router } = renderApp('/preferences')

    await screen.findByRole('heading', { name: 'Welcome back' })
    expect(router.state.location.search).toBe('?next=%2Fpreferences')
  })
})
