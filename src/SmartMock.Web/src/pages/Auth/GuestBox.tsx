/* "Got a share code?" on the log in page and the phone start page (docs/05 section 5.1): the way in for a
   guest. Compact on phones, so the start page still fits one screen. */
import { useId } from 'react'
import { useNavigate } from 'react-router'
import { CodeForm } from '../../components/CodeForm'
import { CodeIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'

export function GuestBox() {
  const t = useT()
  const navigate = useNavigate()
  const titleId = useId()

  return (
    // The start page's bottom bar hides by this class name (global.css).
    <section
      aria-labelledby={titleId}
      className="guest-box grid grid-cols-[minmax(0,1fr)] gap-3 rounded-[22px] border-[1.5px] border-dashed border-accent/50 bg-accent-soft px-5 py-[18px] phone:gap-2.5 phone:rounded-[18px] phone:px-3.5 phone:py-3"
    >
      <div className="flex items-center gap-3 phone:gap-2.5">
        <span className="grid size-10 flex-none place-items-center rounded-full bg-accent text-on-accent phone:size-[34px]">
          <CodeIcon className="size-5 phone:size-[17px]" />
        </span>
        <div className="min-w-0">
          <h2 id={titleId} className="text-[1.02rem] tracking-[-0.01em] phone:text-[0.98rem]">
            {t('guestBox.title')}
          </h2>
          <p className="text-[0.85rem] font-medium opacity-80 phone:text-[0.82rem] phone:leading-snug">
            {t('guestBox.text')}
          </p>
        </div>
      </div>
      <CodeForm
        label={t('share.codeLabel')}
        labelHidden
        button={t('guestBox.open')}
        buttonVariant="accent-outline"
        onCode={(code) => void navigate(`/s/${code}`)}
      />
      <p className="text-[0.85rem] text-muted phone:hidden">{t('guestBox.more')}</p>
    </section>
  )
}
