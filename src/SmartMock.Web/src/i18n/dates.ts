/* Days are counted, and times shown, in Philippine time (docs/05 section 8). */
import { htmlLang, type Language, type Translate } from './t'

const DAY_MS = 86_400_000

/** The day in Manila, as yyyy-MM-dd. */
export function manilaDate(at: Date) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(at)
}

/** The time of day in Manila, such as "3:42 PM". */
export function timeText(language: Language, at: Date) {
  return new Intl.DateTimeFormat(`${htmlLang[language]}-PH`, {
    timeZone: 'Asia/Manila',
    hour: 'numeric',
    minute: '2-digit',
  }).format(at)
}

/** Calendar days from then to now: 0 for today, whatever the hour. */
export function daysAgo(then: Date, now = new Date()) {
  return Math.round((Date.parse(manilaDate(now)) - Date.parse(manilaDate(then))) / DAY_MS)
}

/** "today", "yesterday" or "3 days ago". */
export function agoText(t: Translate, then: Date, now = new Date()) {
  const days = daysAgo(then, now)
  if (days <= 0) return t('date.today')
  return days === 1 ? t('date.yesterday') : t('date.daysAgo', { n: days })
}
