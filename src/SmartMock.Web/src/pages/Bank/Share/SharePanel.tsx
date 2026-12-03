/* The share panel under the bank band (docs/05 section 5.7). */
import { useId, useState } from 'react'
import { useBank } from '../../../api/banks'
import { SHARE_DAYS, useTurnOnSharing } from '../../../api/sharing'
import { useErrorToast } from '../../../api/useErrorToast'
import { Button } from '../../../components/Button'
import { Filled } from '../../../components/Filled'
import { useToast } from '../../../components/toastContext'
import { useT } from '../../../i18n/languageContext'
import { SharingOn } from './SharingOn'

export function SharePanel({ id, bankId, onClose }: { id: string; bankId: number; onClose: () => void }) {
  const t = useT()
  const titleId = useId()
  // Asked for again as the panel opens, for the latest count of copies and end date.
  const bank = useBank(bankId).data
  /** Set when sharing is turned on or off here: the button pressed goes, so the new view takes the focus. */
  const [turned, setTurned] = useState<'on' | 'off' | null>(null)

  if (!bank) return null

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="grid animate-pop grid-cols-[minmax(0,1fr)] gap-3 rounded-card border-2 border-accent bg-surface p-[18px] shadow-[0_0_0_5px_var(--accent-soft)]"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id={titleId} className="text-[1.05rem]">
          {t('share.title')}
        </h2>
        <Button variant="ghost" size="sm" onClick={onClose}>
          {t('common.close')}
        </Button>
      </div>
      {bank.share ? (
        <SharingOn
          bankId={bankId}
          ready={bank.readyCount}
          share={bank.share}
          takeFocus={turned === 'on'}
          onTurningOff={() => setTurned('off')}
        />
      ) : (
        <SharingOff
          bankId={bankId}
          ready={bank.readyCount}
          takeFocus={turned === 'off'}
          onTurningOn={() => setTurned('on')}
        />
      )}
    </section>
  )
}

type SharingOffProps = { bankId: number; ready: number; takeFocus: boolean; onTurningOn: () => void }

function SharingOff({ bankId, ready, takeFocus, onTurningOn }: SharingOffProps) {
  const t = useT()
  const toast = useToast()
  const showError = useErrorToast()
  const turnOn = useTurnOnSharing(bankId)
  const whyId = useId()

  async function start() {
    if (turnOn.isPending) return
    onTurningOn()
    try {
      await turnOn.mutateAsync()
      toast(t('share.turnedOn'))
    } catch (error) {
      showError(error)
    }
  }

  return (
    <>
      <p className="max-w-[65ch]">
        <Filled
          text={t('share.intro')}
          parts={{ test: <b>{t('share.introTest')}</b>, copy: <b>{t('share.introCopy')}</b> }}
        />
      </p>
      <ul className="grid list-disc gap-1 pl-[18px] text-[0.9rem] text-muted">
        <li>
          <Filled
            text={t(ready === 1 ? 'share.factReadyOne' : 'share.factReady')}
            parts={{ n: <b className="num">{ready}</b> }}
          />
        </li>
        <li>{t('share.factName')}</li>
        <li>{t('share.factEnds', { days: SHARE_DAYS })}</li>
      </ul>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Button
          variant="primary"
          autoFocus={takeFocus}
          disabled={ready === 0}
          aria-describedby={ready === 0 ? whyId : undefined}
          onClick={() => void start()}
        >
          {t('share.turnOn')}
        </Button>
        {ready === 0 && (
          <span id={whyId} className="text-[0.8rem] text-muted">
            {t('errors.share_no_ready')}
          </span>
        )}
      </div>
    </>
  )
}
