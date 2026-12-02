/* Preferences (docs/05 section 5.13). The only one in version 1 is the app language. */
import { useId } from 'react'
import { ApiError } from '../../api/client'
import { errorCode, errorText } from '../../api/errorText'
import { usePreferences, useSaveLanguage } from '../../api/preferences'
import { cx } from '../../components/cx'
import { CheckIcon } from '../../components/icons'
import { useToast } from '../../components/toastContext'
import { useLanguage } from '../../i18n/languageContext'
import { htmlLang, languages, translate, type Language } from '../../i18n/t'

export function PreferencesPage() {
  const { language, t } = useLanguage()
  usePreferences()
  const save = useSaveLanguage()
  const toast = useToast()
  const headingId = useId()
  const groupName = useId()

  function choose(next: Language) {
    if (save.isPending) return
    save.mutate(next, {
      // In the new language, which the page isn't showing yet.
      onSuccess: () => toast(translate(next, 'preferences.saved')),
      onError: (error) => {
        // A 401 goes to log in, which says enough.
        if (error instanceof ApiError && error.status === 401) return
        toast(errorText(t, errorCode(error, ['language'])))
      },
    })
  }

  return (
    <div className="mx-auto grid max-w-[680px] gap-[22px]">
      <div>
        <h1>{t('preferences.title')}</h1>
        <p className="mt-1.5 text-muted">{t('preferences.sub')}</p>
      </div>
      <section className="grid gap-3.5 rounded-card border border-line bg-surface p-5 shadow-raised">
        <div>
          <h2 id={headingId} className="mb-1 text-[1.15rem]">
            {t('preferences.language')}
          </h2>
          <p className="max-w-[60ch] text-[0.85rem] text-muted">{t('preferences.languageHint')}</p>
        </div>
        <div role="radiogroup" aria-labelledby={headingId} className="grid grid-cols-2 gap-2.5 [@media(width<=560px)]:grid-cols-1">
          {languages.map((code) => {
            const chosen = code === language
            return (
              // Each card is written in its own language.
              <label
                key={code}
                lang={htmlLang[code]}
                className={cx(
                  'relative flex cursor-pointer items-center gap-3 rounded-2xl border-[1.5px] bg-surface p-3.5 transition-[border-color,box-shadow] duration-150 has-focus-visible:outline-[3px] has-focus-visible:outline-offset-[6px] has-focus-visible:outline-accent',
                  chosen ? 'border-accent shadow-[0_0_0_4px_var(--accent-soft)]' : 'border-line hover:border-muted',
                )}
              >
                <input
                  type="radio"
                  name={groupName}
                  value={code}
                  checked={chosen}
                  onChange={() => choose(code)}
                  className="sr-only"
                />
                <span
                  aria-hidden="true"
                  className={cx(
                    'num grid size-[42px] flex-none place-items-center rounded-xl text-[0.85rem] font-bold',
                    chosen ? 'bg-accent text-on-accent' : 'bg-sunk',
                  )}
                >
                  {code.toUpperCase()}
                </span>
                <span className="grid min-w-0 flex-1 gap-0.5">
                  <b className="text-base">{translate(code, 'language.name')}</b>
                  <span className="text-[0.82rem] text-muted">{translate(code, 'language.description')}</span>
                </span>
                <span aria-hidden="true" className="grid size-[22px] flex-none place-items-center text-accent">
                  {chosen && <CheckIcon className="size-5" />}
                </span>
              </label>
            )
          })}
        </div>
      </section>
    </div>
  )
}
