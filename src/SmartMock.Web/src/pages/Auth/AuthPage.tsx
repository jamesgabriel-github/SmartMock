/* Log in and sign up (docs/05 section 5.1). Desktop keeps the form on the page; phones get a start page
   whose button opens the form in a panel from the bottom. Both have the share-code box. */
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/Button'
import { LogoIcon } from '../../components/icons'
import { LanguageSwitch } from '../../components/LanguageSwitch'
import { PHONE, useMediaQuery } from '../../components/useMediaQuery'
import { useT } from '../../i18n/languageContext'
import { panelClosed } from '../../routing/paths'
import { AuthForm } from './AuthForm'
import { AuthSheet } from './AuthSheet'
import { CardStack, FittedCardStack } from './CardStack'
import { GuestBox } from './GuestBox'
import { HeroTitle, Lede } from './Hero'
import { authTitle, type AuthMode } from './validate'

const pathFor: Record<AuthMode, string> = { login: '/login', signup: '/signup' }

export function AuthPage() {
  const phone = useMediaQuery(PHONE)
  const location = useLocation()
  const navigate = useNavigate()
  const mode: AuthMode = location.pathname.startsWith('/signup') ? 'signup' : 'login'
  const panelOpen = (location.state as { panel?: string } | null)?.panel !== 'closed'

  // The mode and the panel live in the address and its state; ?next stays along.
  const show = (nextMode: AuthMode, state: unknown) =>
    void navigate({ pathname: pathFor[nextMode], search: location.search }, { replace: true, state })

  const switchMode = (nextMode: AuthMode) => {
    if (nextMode !== mode) show(nextMode, location.state)
  }

  // Widening past the phone size closes the panel for good.
  const wasPhone = useRef(phone)
  useEffect(() => {
    if (wasPhone.current && !phone) show(mode, panelClosed)
    wasPhone.current = phone
  })

  return phone ? (
    <StartPage
      mode={mode}
      panelOpen={panelOpen}
      onOpen={() => show('login', null)}
      onClose={() => show(mode, panelClosed)}
      onModeChange={switchMode}
    />
  ) : (
    <DesktopPage mode={mode} onModeChange={switchMode} />
  )
}

type FormProps = { mode: AuthMode; onModeChange: (mode: AuthMode) => void }

function DesktopPage({ mode, onModeChange }: FormProps) {
  const t = useT()

  return (
    <main className="relative mx-auto grid min-h-svh max-w-[1060px] animate-view-in grid-cols-[1.15fr_1fr] items-center gap-14 py-12 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] max-[880px]:gap-7">
      <LanguageSwitch className="absolute top-3 right-[max(16px,env(safe-area-inset-right,0px))]" />
      <div className="grid min-w-0 gap-[18px]">
        <div className="flex items-center gap-[9px] font-display text-[1.35rem] font-bold tracking-tight">
          <LogoIcon className="size-10" /> SmartMock
        </div>
        <HeroTitle className="text-[clamp(2rem,4.4vw,3.2rem)]" />
        <Lede className="text-[1.08rem]" />
        <CardStack className="mt-2.5 max-w-[440px]" />
      </div>
      <div className="grid min-w-0 gap-4">
        <AuthForm
          mode={mode}
          onModeChange={onModeChange}
          className="gap-[15px] rounded-sheet border border-line p-7 shadow-float"
          head={<h2>{t(authTitle[mode])}</h2>}
        />
        <GuestBox />
      </div>
    </main>
  )
}

type StartPageProps = FormProps & {
  panelOpen: boolean
  onOpen: () => void
  onClose: () => void
}

/** The whole start page fits one screen. */
function StartPage({ mode, panelOpen, onOpen, onClose, onModeChange }: StartPageProps) {
  const button = useRef<HTMLButtonElement>(null)
  const t = useT()

  return (
    <div className="landing flex min-h-svh flex-col">
      <header className="border-b border-line">
        <div className="flex items-center justify-between gap-3 py-2 pr-[max(8px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
          <div className="flex items-center gap-[9px] font-display text-[1.05rem] font-bold tracking-tight">
            <LogoIcon /> SmartMock
          </div>
          {/* A 44px tap area that doesn't make the bar taller. */}
          <LanguageSwitch className="-my-[7px]" />
        </div>
      </header>
      {/* Clipped sideways: the demo cards are drawn wider than a small phone before they're scaled down. */}
      <main className="flex w-full flex-[1_0_auto] flex-col gap-3.5 overflow-x-clip py-4 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] [@media(height<700px)]:gap-3 [@media(height<700px)]:pt-3">
        <div className="grid gap-3.5 [@media(height<700px)]:gap-3">
          <HeroTitle className="text-[1.65rem]" />
          <Lede className="text-[0.95rem] leading-normal" />
        </div>
        <FittedCardStack />
        <GuestBox />
      </main>
      {/* Sticky, not fixed, so nothing stays hidden behind it once scrolled to the end. */}
      <div className="landing-bar sticky bottom-0 z-[15] border-t border-line bg-bg/88 pt-3 pr-[max(16px,env(safe-area-inset-right,0px))] pb-[calc(12px+env(safe-area-inset-bottom,0px))] pl-[max(16px,env(safe-area-inset-left,0px))] backdrop-blur-[10px]">
        <Button ref={button} variant="primary" size="big" className="w-full" aria-haspopup="dialog" onClick={onOpen}>
          {t('auth.logInOrSignUp')}
        </Button>
      </div>
      {panelOpen && <AuthSheet mode={mode} onModeChange={onModeChange} onClose={onClose} returnFocusTo={button} />}
    </div>
  )
}
