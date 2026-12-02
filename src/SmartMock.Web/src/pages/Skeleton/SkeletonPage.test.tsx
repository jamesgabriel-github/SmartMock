import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SkeletonPage } from './SkeletonPage'

function renderPage() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SkeletonPage />
    </QueryClientProvider>,
  )
}

describe('SkeletonPage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('shows what the health check answered', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"status":"ok"}'))
    vi.stubGlobal('fetch', fetchMock)
    renderPage()
    expect(await screen.findByText('API status: ok')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/health', expect.anything())
  })

  it('says so when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 502 })))
    renderPage()
    expect(await screen.findByText('The API isn’t reachable')).toBeInTheDocument()
  })
})
