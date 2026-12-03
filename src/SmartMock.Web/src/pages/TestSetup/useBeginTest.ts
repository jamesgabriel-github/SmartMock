/* Starting a test from a bank and opening it: setup's Start button, and Quick practice on Home. */
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { useStartTest, type TestSettings } from '../../api/attempts'
import { banksKey, type BankSummary } from '../../api/banks'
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
