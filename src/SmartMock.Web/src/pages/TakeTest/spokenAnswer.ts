/* Where heard words go (docs/05 section 5.10). They only fill in the answer; grading is the server's, the same
   as for a typed one. */
import type { TestItem } from '../../api/attempts'
import { ANSWER_SEPARATOR } from '../Bank/questionForm'
import type { Draft } from './answers'

/** As the server compares text: letter case, spaces, accents, curly quotes and one final period don't count. */
const plain = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\.$/, '')

/** Without the punctuation a recognizer adds or leaves out. A minus sign and a decimal point stay. */
const loose = (text: string) =>
  plain(text)
    .replace(/(?<=\d),(?=\d{3})/g, '')
    .replace(/(?<=\p{L})-(?=\p{L})/gu, ' ')
    .replace(/[.,!?;:'"](?!\d)/g, '')
    .trim()

const LETTERS = ['a', 'b', 'c', 'd']

/** The option meant: "letter B", the words of one option, or "B". */
function pickChoice(said: string, choices: string[]) {
  const bubble = (letter: string) => {
    const at = LETTERS.indexOf(letter)
    return at >= 0 && at < choices.length ? at : null
  }
  const only = (same: (text: string) => string) => {
    const found = choices.flatMap((choice, i) => (same(choice) === same(said) ? [i] : []))
    return found.length === 1 ? found[0] : null
  }
  const words = loose(said)
  const named = /^letter ([a-d])$/.exec(words)
  // An option's own words come before a bare letter, since an option can be a letter, such as a blood type.
  return named ? bubble(named[1]) : (only(plain) ?? only(loose) ?? bubble(words))
}

function pickTruth(said: string) {
  const words = loose(said).split(' ')
  const has = (...any: string[]) => words.some((word) => any.includes(word))
  const yes = has('true', 'tama', 'totoo')
  const no = has('false', 'mali')
  // Both, neither or a "not" could mean either one.
  if (yes === no || has('not', 'hindi')) return null
  return yes ? 'True' : 'False'
}

const wholeWord = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}-])${word}(?![\\p{L}\\p{N}-])`, 'iu')
const AND = wholeWord('and')
const AT = wholeWord('at')

/** The items in a spoken list. A pause separates them like a comma, and so does "at" in Filipino. */
function listItems(segments: string[], filipino: boolean) {
  return segments
    .flatMap((segment) => segment.split(';'))
    .flatMap((part) => part.split(ANSWER_SEPARATOR))
    .flatMap((part) => part.split(AND))
    .flatMap((part) => (filipino ? part.split(AT) : part))
    .map((part) => part.trim().replace(/[.!?]+$/, ''))
    .filter(Boolean)
}

/** The empty boxes are filled first. A list that doesn't fit in them starts again from box 1. */
function fillBoxes(boxes: string[], heard: string[]) {
  const empty = boxes.flatMap((box, i) => (box.trim() ? [] : [i]))
  if (heard.length > empty.length) return boxes.map((box, i) => heard[i] ?? box)
  return boxes.map((box, i) => heard[empty.indexOf(i)] ?? box)
}

/** The draft with the heard words in it, or null if they pick no option and neither true nor false.
    @param segments The stretches of speech, which end at a pause. */
export function answerFromSpeech(item: TestItem, draft: Draft, segments: string[]): Draft | null {
  const said = segments.join(' ').trim()
  switch (item.runAs) {
    case 'multipleChoice': {
      const choice = pickChoice(said, item.choices ?? [])
      return choice === null ? null : { ...draft, choice }
    }
    case 'trueFalse': {
      const text = pickTruth(said)
      return text === null ? null : { ...draft, text }
    }
    case 'enumeration':
      return { ...draft, items: fillBoxes(draft.items, listItems(segments, item.language === 'fil')) }
    default:
      return { ...draft, text: said }
  }
}
