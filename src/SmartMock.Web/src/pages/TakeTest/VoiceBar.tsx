/* The voice bar of a question in a voice test (docs/05 section 5.10). The question is read as it appears, and
   Read aloud says it again (Gab, 2026-12-04). A spoken answer is shown first, and fills in the answer only
   when it's used. The bar goes away once the question is checked, and takes the voice and microphone with it. */
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { TestItem } from '../../api/attempts'
import { Button } from '../../components/Button'
import { MicIcon, SpeakerIcon } from '../../components/icons'
import { useT } from '../../i18n/languageContext'
import type { Draft } from './answers'
import { canListen, canSpeak, readAloud, stopSpeaking, voiceTagOf } from './speech'
import { answerFromSpeech } from './spokenAnswer'
import { useListening } from './useListening'

/** The sheet slides in first, and a question only passed over isn't read. */
const READ_AFTER_MS = 400

type VoiceBarProps = {
  item: TestItem
  draft: Draft
  /** A check, submit or Leave is on its way. */
  busy: boolean
  /** The heard words, put where the answer goes. */
  onUse: (draft: Draft) => void
}

export function VoiceBar({ item, draft, busy, onUse }: VoiceBarProps) {
  const t = useT()
  const { listening, heard, error, start, finish, cancel, clear } = useListening(voiceTagOf(item))
  /** The words used picked nothing. */
  const [unmatched, setUnmatched] = useState(false)
  const toRead = useRef<number>(undefined)
  const micButton = useRef<HTMLButtonElement>(null)

  const readNew = useEffectEvent(() => readAloud(item))
  useEffect(() => {
    toRead.current = window.setTimeout(() => readNew(), READ_AFTER_MS)
    // Some browsers keep talking through a reload.
    window.addEventListener('pagehide', stopSpeaking)
    return () => {
      window.clearTimeout(toRead.current)
      window.removeEventListener('pagehide', stopSpeaking)
      stopSpeaking()
    }
  }, [])

  const micOff = useEffectEvent(() => cancel())
  useEffect(() => {
    if (busy) micOff()
  }, [busy])

  function read() {
    window.clearTimeout(toRead.current)
    // The microphone would only hear the question.
    cancel()
    readAloud(item)
  }

  function speak() {
    if (listening) return finish()
    window.clearTimeout(toRead.current)
    stopSpeaking()
    setUnmatched(false)
    start()
  }

  function use() {
    const next = answerFromSpeech(item, draft, heard.segments)
    if (!next) return setUnmatched(true)
    setUnmatched(false)
    clear()
    onUse(next)
  }

  function discard() {
    setUnmatched(false)
    clear()
    micButton.current?.focus()
  }

  if (!canSpeak() && !canListen()) return null

  // A list shows where it will be split at a pause.
  const words =
    item.runAs === 'enumeration'
      ? heard.segments.map((segment) => segment.replace(/[.,]+$/, '')).join(', ')
      : heard.segments.join(' ')
  const problem = error
    ? t(error === 'micOff' ? 'voice.micOff' : 'voice.listenFailed')
    : unmatched
      ? t('voice.noMatch')
      : null

  return (
    <div className="mt-[18px] flex flex-wrap items-center gap-2 rounded-card bg-sunk px-3 py-2.5">
      {canSpeak() && (
        <Button size="sm" onClick={read}>
          <SpeakerIcon />
          {t('voice.readAloud')}
        </Button>
      )}
      {canListen() && (
        <Button ref={micButton} size="sm" variant={listening ? 'listening' : 'default'} disabled={busy} onClick={speak}>
          <MicIcon />
          {t(listening ? 'voice.listening' : 'voice.speakAnswer')}
        </Button>
      )}
      {(words || heard.partial) && (
        <div data-testid="heard" className="flex basis-full flex-wrap items-center gap-2 text-[0.95rem]">
          <span className="text-[0.7rem] font-bold tracking-wider text-muted uppercase">{t('voice.heard')}</span>{' '}
          <span className="min-w-0 wrap-anywhere">
            {words} {heard.partial && <i className="text-muted">{heard.partial}</i>}
          </span>
          {words && !listening && (
            <span className="flex flex-wrap gap-2">
              <Button variant="primary" size="sm" disabled={busy} onClick={use}>
                {t('voice.use')}
              </Button>
              <Button variant="ghost" size="sm" onClick={discard}>
                {t('voice.discard')}
              </Button>
            </span>
          )}
        </div>
      )}
      {/* Says what was heard once the microphone is off, so it doesn't hear the screen reader. */}
      <p role="status" className="sr-only">
        {words && !listening ? `${t('voice.heard')}: ${words}` : ''}
      </p>
      {problem && (
        <p role="alert" className="basis-full text-[0.84rem] font-semibold text-bad">
          {problem}
        </p>
      )}
    </div>
  )
}
