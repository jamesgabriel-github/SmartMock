/* Days are counted, and times shown, in Philippine time (docs/05 section 8). */
import { htmlLang, type Language, type Translate } from './t'

const DAY_MS = 86_400_000

/** The day in Manila, as yyyy-MM-dd. */
export function manilaDate(at: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(at)
}

/** The hour of the day in Manila, 0 to 23. */
export function manilaHour(at: Date) {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', hourCycle: 'h23' }).format(at))
}

/** A yyyy-MM-dd day, which is formatted in UTC so that no time zone can move it. */
function formatDay(language: Language, day: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat(`${htmlLang[language]}-PH`, { ...options, timeZone: 'UTC' }).format(Date.parse(day))
}

/** A day in full, such as "Tuesday, December 1". */
export const dayText = (language: Language, day: string) =>
  formatDay(language, day, { weekday: 'long', month: 'long', day: 'numeric' })

/** The short name of a day's weekday, such as "Tue". */
export const weekdayText = (language: Language, day: string) => formatDay(language, day, { weekday: 'short' })

/** The time of day in Manila, such as "3:42 PM". */
export function timeText(language: Language, at: Date) {
  return new Intl.DateTimeFormat(`${htmlLang[language]}-PH`, {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
  }).format(at)
}

/** A day in Manila without its year, such as "Dec 31". */
export function shortDateText(language: Language, at: Date) {
  return new Intl.DateTimeFormat(`${htmlLang[language]}-PH`, {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  }).format(at)
}

/** Calendar days from then to now: 0 for today, whatever the hour. */
export function daysAgo(then: Date, now = new Date()) {
  return Math.round((Date.parse(manilaDate(now)) - Date.parse(manilaDate(then))) / DAY_MS)
}

/** Calendar days from now to then: 0 for later today, 1 for tomorrow. */
export const daysUntil = (then: Date, now = new Date()) => daysAgo(now, then)

/** "today", "yesterday" or "3 days ago". */
export function agoText(t: Translate, then: Date, now = new Date()) {
  const days = daysAgo(then, now)
  if (days <= 0) return t('date.today')
  return days === 1 ? t('date.yesterday') : t('date.daysAgo', { n: days })
}
