import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMe } from '../api/session'
import { LanguageContext } from './languageContext'
import { keepSignedOutLanguage, signedOutLanguage } from './signedOutLanguage'
import { htmlLang, translate, type Language } from './t'

/** The app language: the account's when signed in, otherwise the one chosen in this browser. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const accountLanguage = useMe().data?.language
  const [chosen, setChosen] = useState(signedOutLanguage)
  const language = accountLanguage ?? chosen

  useEffect(() => {
    document.documentElement.lang = htmlLang[language]
  }, [language])

  const value = useMemo(
    () => ({
      language,
      t: (key: Parameters<typeof translate>[1], vars?: Parameters<typeof translate>[2]) => translate(language, key, vars),
      chooseSignedOutLanguage: (next: Language) => {
        keepSignedOutLanguage(next)
        setChosen(next)
      },
    }),
    [language],
  )

  return <LanguageContext value={value}>{children}</LanguageContext>
}
