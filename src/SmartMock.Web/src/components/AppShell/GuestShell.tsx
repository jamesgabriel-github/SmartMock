/* The shell for someone who isn't signed in on a shared bank's pages (docs/05 section 4): who they are, the
   language and the way to log in. Nothing else. */
import { Outlet, useNavigate } from 'react-router'
import { useT } from '../../i18n/languageContext'
import { Button } from '../Button'
import { cx } from '../cx'
import { LanguageSwitch } from '../LanguageSwitch'
import { Pill } from '../Pill'
import { PHONE, useMediaQuery } from '../useMediaQuery'
import { Brand, ShellHeader, ShellMain } from './ShellParts'

/** @param focus For taking a test: no way to log in, so the test's own Leave is the way out. */
export function GuestShell({ focus = false }: { focus?: boolean }) {
  const t = useT()
  const navigate = useNavigate()
  const phone = useMediaQuery(PHONE)
  // On phones there isn't room beside the log in button, so the switch has a line of its own.
  const twoLines = phone && !focus

  return (
    <>
      <ShellHeader className={cx('flex-wrap gap-x-3 py-2.5 phone:pt-1.5', twoLines ? 'phone:pb-0' : 'phone:pb-1.5')}>
        <Brand wordClassName="phone:sr-only" />
        <Pill tone="accent">{t('guest.pill')}</Pill>
        <span className="flex-1" />
        {!twoLines && <LanguageSwitch className="phone:-mr-2" />}
        {!focus && (
          <Button size="sm" onClick={() => void navigate('/login')}>
            {t('auth.logInOrSignUp')}
          </Button>
        )}
        {twoLines && <LanguageSwitch className="-mr-2 -mb-0.5 w-full justify-end" />}
      </ShellHeader>
      {/* A question sheet slides in from the right, which mustn't make the page scroll sideways. */}
      <ShellMain className={cx('pb-[90px]', focus && 'overflow-x-clip')}>
        <Outlet />
      </ShellMain>
    </>
  )
}
