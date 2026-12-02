/* The small t() helper over our two dictionaries. */
import { en } from './en'
import { tl } from './tl'

export type Language = 'en' | 'tl'
export type MessageKey = keyof typeof en
export type Vars = Record<string, string | number>
export type Translate = (key: MessageKey, vars?: Vars) => string

export const languages: readonly Language[] = ['en', 'tl']

/** The value for lang attributes: Tagalog is written fil. */
export const htmlLang: Record<Language, string> = { en: 'en', tl: 'fil' }

const dictionaries: Record<Language, Record<MessageKey, string>> = { en, tl }

/** The text for a key, with each {name} filled from vars. A {name} without a value stays as it is. */
export function translate(language: Language, key: MessageKey, vars?: Vars) {
  return dictionaries[language][key].replace(/\{(\w+)\}/g, (mark, name: string) =>
    vars && name in vars ? String(vars[name]) : mark,
  )
}

/** For keys built at run time, such as errors.<code>. */
export function isMessageKey(key: string): key is MessageKey {
  return Object.hasOwn(en, key)
}
