/* The language before anyone signs in: the switch's choice, kept in this browser only,
   or else the browser's own language. */
import type { Language } from './t'

const STORE_KEY = 'smartmock.language'

export function browserLanguage(preferred = navigator.languages?.[0] ?? navigator.language): Language {
  return /^(fil|tl)/i.test(preferred ?? '') ? 'tl' : 'en'
}

export function signedOutLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORE_KEY)
    if (saved === 'en' || saved === 'tl') return saved
  } catch {
    // Storage can be blocked; the browser's language still works.
  }
  return browserLanguage()
}

export function keepSignedOutLanguage(language: Language) {
  try {
    localStorage.setItem(STORE_KEY, language)
  } catch {
    // Then the choice lasts until the page is closed.
  }
}
