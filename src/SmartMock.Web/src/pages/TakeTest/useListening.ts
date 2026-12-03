/* Hearing a spoken answer with the browser's SpeechRecognition (docs/05 section 5.10). */
import { useEffect, useRef, useState } from 'react'

type Results = ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>

/** The parts of SpeechRecognition used here, which TypeScript doesn't describe. */
type Recognition = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: Results }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type Browser = { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }

/** The stretches of speech, which end at a pause, and the words still being recognized. */
export type Heard = { segments: string[]; partial: string }

export type ListenError = 'micOff' | 'failed'

const nothing: Heard = { segments: [], partial: '' }

/** Once the microphone is off, nothing is still being recognized. */
const settled = (heard: Heard): Heard =>
  heard.partial ? { segments: [...heard.segments, heard.partial], partial: '' } : heard

export function wordsHeard(results: Results): Heard {
  const segments: string[] = []
  const partial: string[] = []
  for (let i = 0; i < results.length; i++) {
    const text = results[i][0].transcript.trim()
    if (!text) continue
    if (!results[i].isFinal) {
      partial.push(text)
      continue
    }
    // Chrome on Android can send what it has heard over again, longer each time.
    const last = segments.at(-1)?.toLowerCase()
    const again = last !== undefined && `${text.toLowerCase()} `.startsWith(`${last} `)
    if (again) segments[segments.length - 1] = text
    else segments.push(text)
  }
  return { segments, partial: partial.join(' ') }
}

/** @param lang The language to listen for, such as en-PH. */
export function useListening(lang: string) {
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState(nothing)
  const [error, setError] = useState<ListenError | null>(null)
  /** The recognition whose events count. */
  const current = useRef<Recognition | null>(null)

  /** Switches the microphone off at once, keeping what's been heard. */
  function cancel() {
    const mic = current.current
    if (!mic) return
    current.current = null
    mic.abort()
    setListening(false)
    setHeard(settled)
  }

  /** Forgets what was heard and what went wrong. */
  function clear() {
    cancel()
    setHeard(nothing)
    setError(null)
  }

  function start() {
    clear()
    const browser = window as Browser
    const Make = browser.SpeechRecognition ?? browser.webkitSpeechRecognition
    if (!Make) return
    try {
      const mic = new Make()
      mic.lang = lang
      // Keeps listening through pauses, until it's tapped off or the browser gives up.
      mic.continuous = true
      mic.interimResults = true
      mic.onresult = (event) => {
        if (current.current === mic) setHeard(wordsHeard(event.results))
      }
      mic.onerror = (event) => {
        if (current.current !== mic) return
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') setError('micOff')
        // Hearing nothing only switches the microphone off (Gab, 2026-12-04).
        else if (event.error !== 'no-speech' && event.error !== 'aborted') setError('failed')
      }
      mic.onend = () => {
        if (current.current !== mic) return
        current.current = null
        setListening(false)
        setHeard(settled)
      }
      mic.start()
      current.current = mic
      setListening(true)
    } catch {
      setError('failed')
    }
  }

  /** Stops listening once the words still on their way are in. */
  function finish() {
    current.current?.stop()
  }

  useEffect(
    () => () => {
      const mic = current.current
      current.current = null
      mic?.abort()
    },
    [],
  )

  return { listening, heard, error, start, finish, cancel, clear }
}
