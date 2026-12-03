/* Starting a test and opening it: setup's Start button, and Quick practice on Home. */
import { useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useStartTest, type TestSettings } from '../../api/attempts'
import { banksKey, type BankSummary } from '../../api/banks'
import { readSharedPreview, refusalOf, useStartSharedTest } from '../../api/sharing'
import { useErrorToast } from '../../api/useErrorToast'

/** The fields a refusal can be about. */
const fields = ['count', 'timerMinutes', 'style', 'mode', 'delivery']

export function useBeginTest() {
  const navigate = useNavigate()
  const client = useQueryClient()
  const showError = useErrorToast()
  const start = useStartTest()

  async function begin(bank: BankSummary, settings: TestSettings) {
    if (start.isPending) return
    try {
      const test = await start.mutateAsync({ bankId: bank.id, ...settings })
      await navigate(`/test/${test.attemptId}`)
    } catch (error) {
      // The banks have been read again by now, so this is the number the bank really has.
      const now = client.getQueryData<BankSummary[]>(banksKey)?.find((b) => b.id === bank.id)
      showError(error, fields, { max: now?.readyCount ?? bank.readyCount })
    }
  }

  return { begin, starting: start.isPending }
}

/** The same from a shared bank, for a signed-in user. */
export function useBeginSharedTest(code: string) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const showError = useErrorToast()
  const start = useStartSharedTest(code)
  /** Up to date at once, unlike start.isPending, so a double tap can't start two tests. */
  const sending = useRef(false)

  async function begin(settings: TestSettings) {
    if (sending.current) return
    sending.current = true
    try {
      const test = await start.mutateAsync(settings)
      await navigate(`/test/${test.attemptId}`)
    } catch (error) {
      // A code found dead or blocked has changed the page, which says it.
      if (refusalOf(error)) return
      // The preview has been read again by now.
      showError(error, fields, { max: readSharedPreview(client, code)?.questionCount ?? settings.count })
    } finally {
      sending.current = false
    }
  }

  return { begin, starting: start.isPending }
}
