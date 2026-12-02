/** Router state that shows the phone start page with its log in panel closed (Gab, 2026-12-02).
    Without it, /login and /signup open the panel. */
export const panelClosed = { panel: 'closed' } as const

export function loginPath(next: string) {
  return `/login?next=${encodeURIComponent(next)}`
}

/** The page to go back to after logging in, only if it's a page on this site. */
export function safeNext(next: string | null): string | null {
  if (!next?.startsWith('/')) return null
  const url = new URL(next, window.location.origin)
  if (url.origin !== window.location.origin || url.pathname.startsWith('//')) return null
  return url.pathname + url.search + url.hash
}
