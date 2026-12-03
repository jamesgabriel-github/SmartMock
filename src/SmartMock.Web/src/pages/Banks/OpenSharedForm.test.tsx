import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { fakeApi, renderApp } from '../../test/app'

const field = () => screen.getByLabelText('Got a code from a classmate?')
const open = () => screen.getByRole('button', { name: 'Open' })

async function banks() {
  const api = fakeApi({ signedIn: true })
  const app = renderApp('/banks')
  await screen.findByRole('heading', { name: 'Question banks' })
  return { api, ...app }
}

describe('the code field on Question banks', () => {
  it('is set up for typing a code', async () => {
    await banks()

    expect(field()).toHaveAttribute('placeholder', 'XXXX-XXXX')
    expect(field()).toHaveAttribute('autocapitalize', 'characters')
    expect(field()).toHaveAttribute('autocomplete', 'off')
    expect(field()).toHaveAttribute('autocorrect', 'off')
    expect(field()).toHaveAttribute('spellcheck', 'false')
    expect(field()).toHaveAttribute('enterkeyhint', 'go')
  })

  it('writes the code as XXXX-XXXX, and opens it without the dash', async () => {
    const { user, router } = await banks()

    await user.type(field(), 'k7qx 4m2pzz')
    expect(field()).toHaveValue('K7QX-4M2P')
    await user.keyboard('{Enter}')

    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P'))
  })

  it('keeps the cursor where a letter is typed in the middle', async () => {
    const { user } = await banks()
    await user.type(field(), 'k7x4')

    await user.type(field(), 'q', { initialSelectionStart: 2, initialSelectionEnd: 2 })

    expect(field()).toHaveValue('K7QX-4')
    expect((field() as HTMLInputElement).selectionStart).toBe(3)
  })

  it('takes a pasted link, without what chat apps add', async () => {
    const { user, router } = await banks()

    await user.click(field())
    await user.paste('https://smartmock.app/s/k7qx4m2p?fbclid=abc')
    expect(field()).toHaveValue('https://smartmock.app/s/k7qx4m2p?fbclid=abc')
    await user.click(open())

    await waitFor(() => expect(router.state.location.pathname).toBe('/s/K7QX4M2P'))
  })

  it.each(['', 'K7QX', 'K7QX4M2O'])('says what a code looks like for "%s", and asks nothing', async (typed) => {
    const { api, user, router } = await banks()

    if (typed) await user.type(field(), typed)
    await user.click(open())

    expect(screen.getByRole('alert')).toHaveTextContent('Enter the 8-character code, like K7QX-4M2P.')
    expect(field()).toHaveAttribute('aria-invalid', 'true')
    expect(field()).toHaveAccessibleDescription('Enter the 8-character code, like K7QX-4M2P.')
    expect(field()).toHaveFocus()
    expect(router.state.location.pathname).toBe('/banks')
    expect(api.calls.some((c) => c.path.startsWith('/api/shared'))).toBe(false)

    await user.type(field(), 'a')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
