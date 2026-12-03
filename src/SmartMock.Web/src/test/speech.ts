/* jsdom has no speech, so the tests that need it put this stand-in there. It's gone after each test. */
import { act } from '@testing-library/react'
import { vi } from 'vitest'

class Utterance {
  text: string
  lang = ''
  voice: { lang: string } | null = null

  constructor(text: string) {
    this.text = text
  }
}

type Result = { isFinal: boolean; 0: { transcript: string } }

/** One go at listening. The test says what the browser hears. */
class Recognition {
  lang = ''
  continuous = false
  interimResults = false
  onresult: ((event: { results: Result[] }) => void) | null = null
  onerror: ((event: { error: string }) => void) | null = null
  onend: (() => void) | null = null
  /** stopping: asked to stop, and not yet done. */
  state: 'idle' | 'listening' | 'stopping' | 'off' = 'idle'

  start() {
    this.state = 'listening'
  }

  stop() {
    this.state = 'stopping'
  }

  abort() {
    this.state = 'off'
  }

  /** Everything heard so far. A text ending in … is still being recognized. */
  hear(...texts: string[]) {
    const results = texts.map((text) => ({
      isFinal: !text.endsWith('…'),
      0: { transcript: text.replace(/…$/, '') },
    }))
    act(() => this.onresult?.({ results }))
  }

  /** The browser stops listening. */
  end() {
    this.state = 'off'
    act(() => this.onend?.())
  }

  fail(error: string) {
    act(() => this.onerror?.({ error }))
    this.end()
  }
}

type Browser = {
  /** It can take spoken answers too, as Chrome and Edge can. */
  listens?: boolean
  /** The microphone can't even be started. */
  micBroken?: boolean
  /** The voices the device has. */
  voices?: { lang: string }[]
}

export function installSpeech({ listens = false, micBroken = false, voices = [] }: Browser = {}) {
  const mics: Recognition[] = []
  const said: Utterance[] = []
  let reading: Utterance[] = []
  vi.stubGlobal('speechSynthesis', {
    speak(utterance: Utterance) {
      said.push(utterance)
      reading.push(utterance)
    },
    cancel() {
      reading = []
    },
    getVoices: () => voices,
  })
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance)
  if (listens) {
    vi.stubGlobal(
      'webkitSpeechRecognition',
      class extends Recognition {
        constructor() {
          super()
          mics.push(this)
        }

        override start() {
          if (micBroken) throw new Error('InvalidStateError')
          super.start()
        }
      },
    )
  }

  return {
    /** Everything asked to be said so far, cut off or not. */
    said: () => said.map(({ text, lang, voice }) => ({ text, lang, voice })),
    /** What's still being read: nothing once the speech is stopped. */
    reading: () => reading.map((utterance) => utterance.text),
    /** Every go at listening, oldest first. */
    mics,
    /** The latest go at listening. */
    mic: () => mics[mics.length - 1],
  }
}
