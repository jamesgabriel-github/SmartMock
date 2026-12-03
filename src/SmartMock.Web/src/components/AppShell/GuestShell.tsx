/* The shell for someone who isn't signed in on a shared bank's pages (docs/05 section 4): who they are, the
   language and the way to log in. Nothing else. */
import { Outlet, useNavigate } from 'react-router'
import { useT } from '../../i18n/languageContext'
import { Button } from '../Button'
import { LanguageSwitch } from '../LanguageSwitch'
import { Pill } from '../Pill'
import { PHONE, useMediaQuery } from '../useMediaQuery'
import { Brand, ShellHeader, ShellMain } from './ShellParts'

export function GuestShell() {
  const t = useT()
  const navigate = useNavigate()
  const phone = useMediaQuery(PHONE)

  return (
    <>
      <ShellHeader className="flex-wrap gap-x-3 py-2.5 phone:pt-1.5 phone:pb-0">
        <Brand wordClassName="phone:sr-only" />
        <Pill tone="accent">{t('guest.pill')}</Pill>
        <span className="flex-1" />
        {!phone && <LanguageSwitch />}
        <Button size="sm" onClick={() => void navigate('/login')}>
          {t('auth.logInOrSignUp')}
        </Button>
        {/* On phones there isn't room beside the button, so the switch has a line of its own. */}
        {phone && <LanguageSwitch className="-mr-2 -mb-0.5 w-full justify-end" />}
      </ShellHeader>
      <ShellMain className="pb-[90px]">
        <Outlet />
      </ShellMain>
    </>
  )
}
