import { SHARE_DAYS } from '../../../api/sharing'
import { daysUntil } from '../../../i18n/dates'

const DAY_MS = 86_400_000

/** When a bank's sharing ends, in calendar days in Manila, and what Keep sharing would change it to. */
export function shareEnd(expiresAt: string, now = new Date()) {
  const end = new Date(expiresAt)
  const keepTo = new Date(now.getTime() + SHARE_DAYS * DAY_MS)
  return {
    end,
    daysLeft: daysUntil(end, now),
    keepTo,
    /** False when it was turned on, or kept on, today: pressing it wouldn't move the date. */
    canKeep: daysUntil(keepTo, end) > 0,
  }
}
