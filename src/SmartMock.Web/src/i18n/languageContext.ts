import { createContext, useContext } from 'react'
import { translate, type Language, type Translate } from './t'

type LanguageValue = {
  language: Language
  t: Translate
  /** For the signed-out switch. Signed in, the account's setting wins. */
  chooseSignedOutLanguage: (language: Language) => void
}

export const LanguageContext = createContext<LanguageValue>({
  language: 'en',
  t: (key, vars) => translate('en', key, vars),
  chooseSignedOutLanguage: () => {},
})

export const useLanguage = () => useContext(LanguageContext)

/** The t() helper in the app language. */
export const useT = () => useContext(LanguageContext).t
