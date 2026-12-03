import type { TestResult } from '../../api/attempts'
import type { MessageKey } from '../../i18n/t'

/** Where a result leads back to. Null when there's nowhere to take another test from. */
export function placeOf({ shareCode, bankId, bankExists }: TestResult) {
  // A test from a shared bank goes back to it, even for its owner.
  if (shareCode !== null) {
    return { page: `/s/${shareCode}`, setup: `/s/${shareCode}/test/new`, back: 'result.backToShared' as MessageKey }
  }
  if (!bankExists || bankId === null) return null
  return { page: `/banks/${bankId}`, setup: `/test/new?bankId=${bankId}`, back: 'result.backToBank' as MessageKey }
}
