import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { errorCode, errorText } from '../../api/errorText'
import { useLogout, type Me } from '../../api/session'
import { useT } from '../../i18n/languageContext'
import { cx } from '../cx'
import { useToast } from '../toastContext'

type AccountMenuProps = {
  me: Me
  /** What's inside the button that opens the menu. */
  children: (open: boolean) => ReactNode
  buttonClassName: (open: boolean) => string
  menuClassName: string
  className?: string
}

const item = 'cursor-pointer rounded-[9px] px-2.5 py-[9px] text-left font-semibold hover:bg-sunk phone:min-h-11'

export function AccountMenu({ me, children, buttonClassName, menuClassName, className }: AccountMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const logout = useLogout()
  const toast = useToast()
  const t = useT()

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  function logOut() {
    setOpen(false)
    logout.mutate(undefined, {
      onError: (error) => toast(errorText(t, errorCode(error))),
    })
  }

  return (
    <div ref={root} className={cx('relative', className)}>
      <button
        ref={button}
        type="button"
        aria-label={t('account.menu')}
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen(!open)}
        className={buttonClassName(open)}
      >
        {children(open)}
      </button>
      {open && (
        <div
          id={menuId}
          className={cx(
            'absolute z-30 grid animate-pop gap-0.5 rounded-card border border-line bg-surface p-1.5 text-left shadow-float',
            menuClassName,
          )}
        >
          <div className="mb-1 grid border-b border-line px-2.5 py-2 wrap-anywhere">
            <b>{me.displayName}</b>
            <span className="text-[0.85rem] text-muted">{me.email}</span>
            <span className="text-[0.85rem] text-muted">{t('account.age', { n: me.age })}</span>
          </div>
          <Link to="/preferences" onClick={() => setOpen(false)} className={cx(item, 'flex items-center justify-between gap-2.5')}>
            <span>{t('preferences.title')}</span>
            <span className="text-[0.85rem] text-muted">{t('language.name')}</span>
          </Link>
          <button type="button" onClick={logOut} className={item}>
            {t('account.logOut')}
          </button>
        </div>
      )}
    </div>
  )
}
