import type { AnswerInput, TestItem } from '../../api/attempts'

/** What's filled in for one question. Only the part for the way it runs is used. */
export type Draft = {
  choice: number | null
  text: string
  items: string[]
}

/** Empty boxes, or what was answered if the question is already checked. */
export function draftFor(item: TestItem): Draft {
  const given = item.check?.response
  return {
    choice: given?.choice ?? null,
    text: given?.text ?? '',
    items: Array.from({ length: item.itemCount ?? 0 }, (_, i) => given?.items?.[i] ?? ''),
  }
}

/** The answer to send, or null while nothing is filled in. */
export function toAnswer(item: TestItem, draft: Draft): AnswerInput | null {
  const { position } = item
  switch (item.runAs) {
    case 'multipleChoice':
      return draft.choice === null ? null : { position, choice: draft.choice }
    case 'enumeration':
      return draft.items.some((entry) => entry.trim()) ? { position, items: draft.items } : null
    default:
      return draft.text.trim() ? { position, text: draft.text } : null
  }
}

/** The draft after a shortcut key, or null if the key picks nothing here: A to D or 1 to 4 for multiple
    choice, T, or F or M (Mali), or 1 and 2 for true or false. */
export function pickByKey(item: TestItem, draft: Draft, key: string): Draft | null {
  if (key.length !== 1) return null
  const pressed = key.toLowerCase()

  if (item.runAs === 'multipleChoice') {
    const letter = 'abcd'.indexOf(pressed)
    const choice = letter >= 0 ? letter : '1234'.indexOf(pressed)
    return choice >= 0 && choice < (item.choices?.length ?? 0) ? { ...draft, choice } : null
  }

  if (item.runAs === 'trueFalse') {
    if (pressed === 't' || pressed === '1') return { ...draft, text: 'True' }
    if (pressed === 'f' || pressed === 'm' || pressed === '2') return { ...draft, text: 'False' }
  }

  return null
}
