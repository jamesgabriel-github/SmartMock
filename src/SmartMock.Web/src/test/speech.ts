/* jsdom has no speech, so the tests that need it put this stand-in there. It's gone after each test. */
import { vi } from 'vitest'

class Utterance {
  text: string
  lang = ''
  voice: { lang: string } | null = null

  constructor(text: string) {
    this.text = text
  }
}

type Browser = {
  /** It can take spoken answers too, as Chrome and Edge can. */
  listens?: boolean
  /** The voices the device has. */
  voices?: { lang: string }[]
}

export function installSpeech({ listens = false, voices = [] }: Browser = {}) {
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
  if (listens) vi.stubGlobal('webkitSpeechRecognition', class {})

  return {
    /** Everything asked to be said so far, cut off or not. */
    said: () => said.map(({ text, lang, voice }) => ({ text, lang, voice })),
    /** What's still being read: nothing once the speech is stopped. */
    reading: () => reading.map((utterance) => utterance.text),
  }
}
