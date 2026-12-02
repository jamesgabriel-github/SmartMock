/* "English | Tagalog" on the signed-out pages (docs/05 section 5.1). */
import { Fragment } from 'react'
import { useLanguage } from '../i18n/languageContext'
import { htmlLang, languages, translate } from '../i18n/t'
import { cx } from './cx'

export function LanguageSwitch({ className }: { className?: string }) {
  const { language, t, chooseSignedOutLanguage } = useLanguage()

  return (
    <div role="group" aria-label={t('language.switch')} className={cx('flex items-center text-[0.82rem] font-bold', className)}>
      {languages.map((code, index) => (
        <Fragment key={code}>
          {index > 0 && (
            <span aria-hidden="true" className="text-line">
              |
            </span>
          )}
          <button
            type="button"
            lang={htmlLang[code]}
            aria-pressed={code === language}
            onClick={() => chooseSignedOutLanguage(code)}
            className={cx(
              'cursor-pointer rounded-full px-2 py-1 phone:min-h-11',
              code === language ? 'text-ink underline decoration-2 underline-offset-4' : 'text-muted hover:text-ink',
            )}
          >
            {translate(code, 'language.name')}
          </button>
        </Fragment>
      ))}
    </div>
  )
}
