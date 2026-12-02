import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { errorCode, errorText } from '../api/errorText'
import { en } from './en'
import { browserLanguage, keepSignedOutLanguage, signedOutLanguage } from './signedOutLanguage'
import { translate, type Translate } from './t'
import { tl } from './tl'

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort()
const keys = Object.keys(en) as (keyof typeof en)[]

describe('the dictionaries', () => {
  it('have the same keys in English and Tagalog', () => {
    expect(Object.keys(tl).sort()).toEqual([...keys].sort())
  })

  it.each(keys)('%s has text in both, with the same placeholders', (key) => {
    expect(en[key].trim()).not.toBe('')
    expect(tl[key].trim()).not.toBe('')
    expect(placeholders(tl[key])).toEqual(placeholders(en[key]))
  })
})

describe('translate', () => {
  it('fills in values', () => {
    expect(translate('en', 'account.age', { n: 18 })).toBe('Age 18')
    expect(translate('tl', 'account.age', { n: 18 })).toBe('Edad 18')
  })

  it('leaves a placeholder without a value', () => {
    expect(translate('en', 'hero.title')).toBe('Turn your notes into a {mark}.')
  })
})

describe('error text', () => {
  const t: Translate = (key, vars) => translate('tl', key, vars)

  it('is looked up by code', () => {
    expect(errorText(t, 'too_young')).toBe('Dapat 13 taong gulang ka pataas para magamit ang SmartMock.')
  })

  it.each([null, 'something_new', 'validation_failed'])('says something went wrong for %s', (code) => {
    expect(errorText(t, code)).toBe('May nangyaring mali. Subukan ulit.')
  })

  it('takes a field problem from the first field asked about', () => {
    const error = new ApiError(400, 'validation_failed', { password: ['password_too_short'], email: ['email_invalid'] })

    expect(errorCode(error, ['email', 'password'])).toBe('email_invalid')
    expect(errorCode(error)).toBeNull()
  })
})

describe('the language before signing in', () => {
  it.each([
    ['fil-PH', 'tl'],
    ['fil', 'tl'],
    ['tl-PH', 'tl'],
    ['TL', 'tl'],
    ['en-PH', 'en'],
    ['ceb', 'en'],
    ['', 'en'],
  ])('follows a browser set to "%s": %s', (preferred, language) => {
    expect(browserLanguage(preferred)).toBe(language)
  })

  it('prefers the choice kept in this browser', () => {
    vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(['fil-PH'])
    expect(signedOutLanguage()).toBe('tl')

    keepSignedOutLanguage('en')

    expect(signedOutLanguage()).toBe('en')
  })

  it('ignores a kept value it does not know', () => {
    localStorage.setItem('smartmock.language', 'fr')

    expect(signedOutLanguage()).toBe('en')
  })
})
