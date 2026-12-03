/* Text or Voice (docs/05 section 5.9). Voice is for signed-in users whose browser can read aloud; guests only
   type or tap, and are told so. */
import { useId } from 'react'
import type { TestDelivery } from '../../api/attempts'
import { Tabs } from '../../components/Tabs'
import { useT } from '../../i18n/languageContext'
import { canListen } from '../TakeTest/speech'

type DeliveryFieldProps = {
  value: TestDelivery
  guest: boolean
  voiceOffered: boolean
  onChange: (delivery: TestDelivery) => void
}

export function DeliveryField({ value, guest, voiceOffered, onChange }: DeliveryFieldProps) {
  const t = useT()
  const hintId = useId()
  const hint = guest
    ? t('setup.guestNote')
    : value === 'voice'
      ? t(canListen() ? 'setup.voiceHint' : 'setup.voiceNoListenHint')
      : null

  const options: { value: TestDelivery; label: string }[] = [{ value: 'text', label: t('delivery.text') }]
  if (voiceOffered) options.push({ value: 'voice', label: t('delivery.voice') })

  return (
    <div className="grid min-w-0 gap-1.5">
      <span aria-hidden="true" className="text-[0.88rem] font-bold">
        {t('setup.delivery')}
      </span>
      <Tabs<TestDelivery>
        pressed
        label={t('setup.delivery')}
        describedBy={hint ? hintId : undefined}
        value={value}
        options={options}
        onChange={onChange}
        className="justify-self-start"
      />
      {/* Here before the hint is, so a screen reader announces it. */}
      <div aria-live="polite">
        {hint && (
          <p id={hintId} className="text-[0.8rem] text-muted">
            {hint}
          </p>
        )}
      </div>
    </div>
  )
}
