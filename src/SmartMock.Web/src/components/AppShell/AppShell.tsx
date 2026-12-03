/* The signed-in shell (docs/05 section 4): a header with the navigation on desktop,
   and a bottom tab bar on phones. */
import type { ComponentType, ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { useDraftCount } from '../../api/banks'
import { useMe, type Me } from '../../api/session'
import { useT } from '../../i18n/languageContext'
import type { MessageKey } from '../../i18n/t'
import { cx } from '../cx'
import { BanksIcon, HomeIcon, LogoIcon, ResultsIcon } from '../icons'
import { PHONE, useMediaQuery } from '../useMediaQuery'
import { AccountMenu } from './AccountMenu'

const pages: ReadonlyArray<{ to: string; label: MessageKey; Icon: ComponentType<{ className?: string }> }> = [
  { to: '/', label: 'nav.home', Icon: HomeIcon },
  { to: '/banks', label: 'nav.banks', Icon: BanksIcon },
  { to: '/results', label: 'nav.results', Icon: ResultsIcon },
]

/** Whether the page belongs under a navigation item (docs/05 section 4). A shared bank's preview is under
    Banks. */
function isUnder(pathname: string, to: string) {
  const path = pathname.toLowerCase().replace(/(?<=.)\/+$/, '')
  if (to === '/') return path === '/'
  if (to === '/banks' && /^\/s\/[^/]+$/.test(path)) return true
  return path === to || path.startsWith(`${to}/`)
}

const initial = (me: Me) => Array.from(me.displayName)[0]?.toUpperCase() ?? ''

const badge =
  'grid place-items-center rounded-full font-mono font-extrabold leading-none transition-[background-color,color] duration-150'

/** What the number on Banks means, for screen readers. It comes after the word Banks. */
function DraftsSpoken({ drafts }: { drafts: number }) {
  const t = useT()
  if (drafts === 0) return null
  return (
    <>
      {' '}
      <span className="sr-only">{t(drafts === 1 ? 'nav.draftsOne' : 'nav.drafts', { n: drafts })}</span>
    </>
  )
}

const brandStyle = 'flex items-center gap-[9px] font-display text-[1.05rem] font-bold tracking-tight'

function Header({ me, phone, focus }: { me: Me; phone: boolean; focus: boolean }) {
  const t = useT()
  const drafts = useDraftCount()
  const { pathname } = useLocation()
  const brand = (
    <>
      <LogoIcon />
      <span className="min-[721px]:max-[880px]:hidden">SmartMock</span>
    </>
  )

  return (
    <header className="sticky top-[env(safe-area-inset-top,0px)] z-20 border-b border-line bg-bg/85 backdrop-blur-[10px]">
      <div className="mx-auto flex max-w-[1040px] items-center gap-[18px] py-2.5 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]">
        {/* During a test the logo goes nowhere: Leave is the way out. */}
        {focus ? (
          <div className={brandStyle}>{brand}</div>
        ) : (
          <Link to="/" aria-label={t('nav.brandHome')} className={brandStyle}>
            {brand}
          </Link>
        )}
        {!phone && !focus && (
          <nav aria-label={t('nav.main')} className="flex gap-1">
            {pages.map(({ to, label, Icon }) => {
              const active = isUnder(pathname, to)
              return (
                <Link
                  key={to}
                  to={to}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'flex items-center gap-2 rounded-full px-4 py-[9px] text-[0.95rem] font-bold transition-[background-color,color] duration-150 ease-soft max-[880px]:px-[13px]',
                    active ? 'bg-ink text-bg' : 'text-muted hover:bg-sunk hover:text-ink',
                  )}
                >
                  <Icon />
                  <span>{t(label)}</span>
                  {to === '/banks' && drafts > 0 && (
                    <>
                      <span
                        aria-hidden="true"
                        className={cx(
                          badge,
                          'h-5 min-w-5 px-1.5 text-[0.72rem]',
                          active ? 'bg-bg text-ink' : 'bg-accent text-on-accent',
                        )}
                      >
                        {drafts}
                      </span>
                      <DraftsSpoken drafts={drafts} />
                    </>
                  )}
                </Link>
              )
            })}
          </nav>
        )}
        <span className="flex-1" />
        {!phone && (
          <AccountMenu
            me={me}
            menuClassName="top-[46px] right-0 w-[260px]"
            buttonClassName={() =>
              'grid size-9 cursor-pointer place-items-center rounded-full border-2 border-ink bg-hl-1 font-display font-extrabold text-on-hl'
            }
          >
            {() => initial(me)}
          </AccountMenu>
        )}
      </div>
    </header>
  )
}

const tab = (active: boolean) =>
  cx(
    'grid min-h-14 w-full cursor-pointer justify-items-center gap-1 pt-1 pb-0.5 font-bold',
    active ? 'text-ink' : 'text-muted',
  )

function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      className={cx(
        'relative grid h-8 w-14 place-items-center rounded-full transition-[background-color,color] duration-200 ease-soft',
        active && 'bg-ink text-bg',
      )}
    >
      {children}
    </span>
  )
}

const tabLabel = 'text-[0.72rem] leading-tight'

function TabBar({ me }: { me: Me }) {
  const t = useT()
  const { pathname } = useLocation()
  const onPreferences = pathname === '/preferences'
  const drafts = useDraftCount()

  return (
    <nav
      aria-label={t('nav.main')}
      data-tabbar
      className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 items-end border-t border-line bg-surface pt-1.5 pr-[max(4px,env(safe-area-inset-right,0px))] pb-[calc(6px+env(safe-area-inset-bottom,0px))] pl-[max(4px,env(safe-area-inset-left,0px))] shadow-float"
    >
      {pages.map(({ to, label, Icon }) => {
        const active = isUnder(pathname, to)
        return (
          <Link key={to} to={to} aria-current={active ? 'page' : undefined} className={tab(active)}>
            <TabIcon active={active}>
              <Icon className="size-[23px]" />
              {to === '/banks' && drafts > 0 && (
                <span
                  aria-hidden="true"
                  // Anchored on its left, so a longer number grows away from the icon.
                  className={cx(
                    badge,
                    'absolute -top-[5px] left-8 h-[18px] min-w-[18px] px-[5px] text-[0.66rem]',
                    'bg-accent text-on-accent shadow-[0_0_0_2px_var(--surface)]',
                  )}
                >
                  {drafts}
                </span>
              )}
            </TabIcon>
            <span className={tabLabel}>{t(label)}</span>
            {to === '/banks' && <DraftsSpoken drafts={drafts} />}
          </Link>
        )
      })}
      <AccountMenu
        me={me}
        className="grid"
        menuClassName="right-1 bottom-[calc(100%+14px)] w-[min(280px,calc(100vw-24px))]"
        buttonClassName={(open) => tab(open || onPreferences)}
      >
        {(open) => (
          <>
            <TabIcon active={open || onPreferences}>
              <span
                aria-hidden="true"
                className={cx(
                  'grid size-[26px] place-items-center rounded-full border-2 bg-hl-1 font-display text-[0.8rem] font-extrabold text-on-hl',
                  open || onPreferences ? 'border-bg' : 'border-current',
                )}
              >
                {initial(me)}
              </span>
            </TabIcon>
            <span className={tabLabel}>{t('nav.account')}</span>
          </>
        )}
      </AccountMenu>
    </nav>
  )
}

/** @param focus For taking a test: no navigation and no tab bar, only the account menu on desktop. */
export function AppShell({ children, focus = false }: { children?: ReactNode; focus?: boolean }) {
  const me = useMe().data
  const phone = useMediaQuery(PHONE)
  const { pathname } = useLocation()
  if (!me) return null

  const tabBar = phone && !focus

  return (
    <>
      <Header me={me} phone={phone} focus={focus} />
      <main
        className={cx(
          'mx-auto max-w-[1040px] pt-7 pr-[max(16px,env(safe-area-inset-right,0px))] pl-[max(16px,env(safe-area-inset-left,0px))]',
          // Room for the tab bar, so nothing hides behind it.
          tabBar ? 'pb-[calc(100px+env(safe-area-inset-bottom,0px))]' : 'pb-[90px]',
          // A question sheet slides in from the right, which mustn't make the page scroll sideways.
          focus && 'overflow-x-clip',
        )}
      >
        <div key={pathname} className="animate-view-in">
          {children ?? <Outlet />}
        </div>
      </main>
      {tabBar && <TabBar me={me} />}
    </>
  )
}
