/* The share panel while sharing is on: the code, when it ends and what the owner can do (docs/05 section 5.7). */
import { useId, useRef, useState } from 'react'
import type { BankShare } from '../../../api/banks'
import { useKeepSharing, useNewShareCode, useTurnOffSharing } from '../../../api/sharing'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { cx } from '../../../components/cx'
import { Filled } from '../../../components/Filled'
import { InlineConfirm } from '../../../components/InlineConfirm'
import { formatCode } from '../../../components/shareCode'
import { useToast } from '../../../components/toastContext'
import { shortDateText } from '../../../i18n/dates'
import { useLanguage } from '../../../i18n/languageContext'
import { shareEnd } from './shareEnd'

type SharingOnProps = {
  bankId: number
  ready: number
  share: BankShare
  /** Sharing was just turned on here, so Copy code takes the focus. */
  takeFocus: boolean
  onTurningOff: () => void
}

export function SharingOn({ bankId, ready, share, takeFocus, onTurningOff }: SharingOnProps) {
  const { t, language } = useLanguage()
  const toast = useToast()
  const showError = useErrorToast()
  const newCode = useNewShareCode(bankId)
  const keep = useKeepSharing(bankId)
  const turnOff = useTurnOffSharing(bankId)
  const [confirming, setConfirming] = useState(false)
  /** The confirm was just closed, so the button that opened it takes the focus back. */
  const [cancelled, setCancelled] = useState(false)
  const codeText = useRef<HTMLSpanElement>(null)
  const newCodeButton = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const codeId = useId()

  const code = formatCode(share.code)
  const ends = shareEnd(share.expiresAt)
  const date = (at: Date) => shortDateText(language, at)
  // The buttons stay pressable while one works, so the focus isn't lost; a second press does nothing.
  const busy = newCode.isPending || keep.isPending || turnOff.isPending

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text)
      toast(done)
    } catch {
      // Blocked, or not offered at all: select the code so it can be copied by hand.
      if (codeText.current) window.getSelection()?.selectAllChildren(codeText.current)
      toast(t('share.copyFailed'))
    }
  }

  async function makeNewCode() {
    if (busy) return
    try {
      await newCode.mutateAsync()
      toast(t('share.newCodeMade'))
    } catch (error) {
      showError(error)
    }
  }

  async function keepSharing() {
    if (busy) return
    try {
      const kept = await keep.mutateAsync()
      // Keep sharing goes once it has nothing to change.
      newCodeButton.current?.focus()
      toast(t('share.kept', { date: date(new Date(kept.expiresAt)) }))
    } catch (error) {
      showError(error)
    }
  }

  function closeConfirm() {
    setConfirming(false)
    setCancelled(true)
  }

  async function stop() {
    if (busy) return
    onTurningOff()
    try {
      await turnOff.mutateAsync()
      toast(t('share.turnedOff'))
    } catch (error) {
      closeConfirm()
      showError(error)
    }
  }

  const endsKey =
    ends.daysLeft > 3
      ? 'share.ends'
      : ends.daysLeft > 1
        ? 'share.endsDays'
        : ends.daysLeft === 1
          ? 'share.endsTomorrow'
          : 'share.endsToday'

  return (
    <>
      <div className="grid justify-items-start gap-2 rounded-card bg-accent-soft px-4 py-3.5">
        <span id={labelId} className="text-[0.72rem] font-bold tracking-[0.08em] text-muted uppercase">
          {t('share.codeLabel')}
        </span>
        <span
          ref={codeText}
          id={codeId}
          role="group"
          aria-labelledby={`${labelId} ${codeId}`}
          className="font-mono text-[2rem] leading-[1.1] font-bold tracking-[0.1em] select-all"
        >
          {code}
        </span>
        <span className="max-w-[60ch] text-[0.8rem] opacity-85">{t('share.codeHelp')}</span>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" autoFocus={takeFocus} onClick={() => void copy(code, t('share.codeCopied'))}>
            {t('share.copyCode')}
          </Button>
          <Button title={share.url} onClick={() => void copy(share.url, t('share.linkCopied'))}>
            {t('share.copyLink')}
          </Button>
        </div>
        <span className="text-[0.8rem] text-muted">{t('share.linkHelp')}</span>
      </div>
      <p className="text-[0.8rem] text-muted">
        <Filled text={t('share.since')} parts={{ date: date(new Date(share.since)) }} />
        {' · '}
        <Filled
          text={t(share.copiesCount === 1 ? 'share.copiesOne' : 'share.copies')}
          parts={{ n: <span className="num">{share.copiesCount}</span> }}
        />
        {' · '}
        <Filled
          text={t(ready === 1 ? 'share.sharesOne' : 'share.shares')}
          parts={{ n: <span className="num">{ready}</span> }}
        />
      </p>
      <p className={cx('text-[0.8rem]', ends.daysLeft > 3 ? 'text-muted' : 'text-warn')}>
        <Filled
          text={t(endsKey)}
          parts={{ n: <span className="num">{ends.daysLeft}</span>, date: <b>{date(ends.end)}</b> }}
        />
      </p>
      {confirming ? (
        <InlineConfirm
          question={t('share.turnOffConfirm')}
          confirmLabel={t('share.turnOffYes')}
          cancelLabel={t('common.cancel')}
          onConfirm={() => void stop()}
          onCancel={closeConfirm}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {ends.canKeep && (
            <Button size="sm" onClick={() => void keepSharing()}>
              {t('share.keep', { date: date(ends.keepTo) })}
            </Button>
          )}
          <Button size="sm" ref={newCodeButton} onClick={() => void makeNewCode()}>
            {t('share.newCode')}
          </Button>
          <Button variant="danger-text" size="sm" autoFocus={cancelled} onClick={() => setConfirming(true)}>
            {t('share.turnOff')}
          </Button>
        </div>
      )}
    </>
  )
}
