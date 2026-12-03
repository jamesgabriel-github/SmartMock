/* The voice bar of a question in a voice test (docs/05 section 5.10). The question is read as it appears, and
   Read aloud says it again (Gab, 2026-12-04). It goes away once the question is checked, and takes the
   reading with it. */
import { useEffect, useEffectEvent } from 'react'
import type { TestItem } from '../../api/attempts'
import { Button } from '../../components/Button'
import { SpeakerIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'
import { canSpeak, readAloud, stopSpeaking } from './speech'

/** The sheet slides in first, and a question only passed over isn't read. */
const READ_AFTER_MS = 400

export function VoiceBar({ item }: { item: TestItem }) {
  const t = useT()

  const readNew = useEffectEvent(() => readAloud(item))
  useEffect(() => {
    const timer = setTimeout(() => readNew(), READ_AFTER_MS)
    // Some browsers keep talking through a reload.
    window.addEventListener('pagehide', stopSpeaking)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('pagehide', stopSpeaking)
      stopSpeaking()
    }
  }, [])

  if (!canSpeak()) return null
  return (
    <div className="mt-[18px] flex flex-wrap items-center gap-2 rounded-card bg-sunk px-3 py-2.5">
      <Button size="sm" onClick={() => readAloud(item)}>
        <SpeakerIcon />
        {t('voice.readAloud')}
      </Button>
    </div>
  )
}
