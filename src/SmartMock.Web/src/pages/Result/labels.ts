import type { RunAs } from '../../api/attempts'
import type { MessageKey } from '../../i18n/t'

/** What each way of running is called. */
export const runAsLabel: Record<RunAs, MessageKey> = {
  multipleChoice: 'style.multipleChoice',
  identification: 'style.identification',
  enumeration: 'format.enumeration',
  trueFalse: 'format.trueFalse',
}
