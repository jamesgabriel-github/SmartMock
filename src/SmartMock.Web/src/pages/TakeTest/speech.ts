/* Voice with the browser's own Web Speech API and nothing else (docs/05 sections 5.9 and 5.10). A voice
   follows the question's language, never the app's. */
import type { TestItem } from '../../api/attempts'
import { translate, type Language } from '../../i18n/t'

/** The browser can read aloud. */
export const canSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window

/** The browser can take spoken answers. */
export const canListen = () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window

/** The language of a question's words. Hand-written questions don't say, and are taken for English. */
const wordsOf = (item: TestItem): Language => (item.language === 'fil' ? 'tl' : 'en')

const voiceTags: Record<Language, string> = { en: 'en-PH', tl: 'fil-PH' }

/** What to read and listen in, for this question. */
export const voiceTagOf = (item: TestItem) => voiceTags[wordsOf(item)]

/** What's said for one question, a part at a time, so each is followed by a short pause. */
export function spokenQuestion(item: TestItem) {
  const language = wordsOf(item)
  const parts = [item.prompt.replace(/_{3,}/g, ` ${translate(language, 'spoken.blank')} `).trim()]
  if (item.runAs === 'multipleChoice') parts.push(...(item.choices ?? []).map((choice, i) => `${'ABCD'[i]}: ${choice}`))
  if (item.runAs === 'trueFalse') parts.push(translate(language, 'spoken.trueOrFalse'))
  if (item.runAs === 'enumeration') parts.push(translate(language, 'spoken.giveAnswers', { n: item.itemCount ?? 0 }))
  return parts
}

/** Reads a question aloud, in place of anything still being read. */
export function readAloud(item: TestItem) {
  if (!canSpeak()) return
  const synth = window.speechSynthesis
  synth.cancel()
  const language = wordsOf(item)
  // Some devices only find a Filipino voice when it's picked for them, and some call it Tagalog.
  const filipino = language === 'tl' ? synth.getVoices().find((voice) => /^(fil|tl)\b/i.test(voice.lang)) : undefined
  for (const part of spokenQuestion(item)) {
    const utterance = new SpeechSynthesisUtterance(part)
    utterance.lang = voiceTagOf(item)
    if (filipino) utterance.voice = filipino
    synth.speak(utterance)
  }
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel()
}
