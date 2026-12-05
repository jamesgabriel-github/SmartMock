/* The Import a test tab against the pretend API, for its tests. */
import { fireEvent, screen, within } from '@testing-library/react'
import { vi } from 'vitest'
import { fakeApi, renderApp } from './app'
import { aBank } from './banks'
import { anImport } from './imports'

export const find = 'POST /api/banks/1/imports'
export const read = 'POST /api/imports/file-text'
export const save = 'POST /api/sources/9/drafts'

export const paper = '1. Which part of the cell controls its activities?\na. Cell wall\n*b. Nucleus'

export const found = (result = anImport()) => ({ status: 201, body: { sourceId: 9, result } })
export const fileText = (text: string, truncated = false) => ({ status: 200, body: { text, truncated, fileName: 'x' } })

type Replies = Record<string, { status: number; body?: unknown }>

export async function open(replies: Replies = {}) {
  const api = fakeApi({
    signedIn: true,
    banks: [aBank(1, 'Biology')],
    replies: { [find]: found(), [read]: fileText(paper), [save]: { status: 201, body: { created: 3 } }, ...replies },
  })
  const app = renderApp('/banks/1?tab=import')
  await screen.findByRole('tab', { name: 'Import a test', selected: true })
  return { api, ...app }
}

export type App = Awaited<ReturnType<typeof open>>

/** Holds back the answers to one call until each is let go. */
export function hold(key: string) {
  const real = globalThis.fetch
  const waiting: (() => void)[] = []
  vi.stubGlobal('fetch', async (path: string, init: RequestInit = {}) => {
    if (`${init.method ?? 'GET'} ${path}` === key) await new Promise<void>((go) => waiting.push(go))
    return real(path, init)
  })
  return waiting
}

export const box = () => screen.getByRole('textbox', { name: 'Test questions' }) as HTMLTextAreaElement
export const findButton = () => screen.getByRole('button', { name: /^(Find questions( again)?|Working…)$/ })
export const uploadButton = () => screen.getByRole('button', { name: 'Upload a file or photos' })
export const popup = () => screen.getByRole('dialog', { name: 'Upload a file or photos' })
export const popupButton = (name: string | RegExp) => within(popup()).getByRole('button', { name })
export const addButton = () => popupButton('Add to the box')
export const choose = (...files: File[]) =>
  fireEvent.change(popup().querySelector('input[type=file]')!, { target: { files } })
export const drag = (files: File[]) => ({ dataTransfer: { types: ['Files'], files } })
export const sent = (api: App['api'], key: string) => api.calls.filter((c) => `${c.method} ${c.path}` === key)

export async function type(user: App['user'], text = paper) {
  await user.click(box())
  await user.paste(text)
}
