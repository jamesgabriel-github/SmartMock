/* "Start a test" on the Results page, and later on Home (docs/05 section 4). */
import { useEffect, useRef } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { readLatestBankId } from '../../api/attempts'
import { banksQuery } from '../../api/banks'

/** Setup for the bank of the latest test, if it still has Ready questions. Otherwise setup picks the first
    bank that has some, which it also does if asking fails. */
async function setupPath(client: QueryClient) {
  try {
    const bankId = await readLatestBankId(client)
    if (bankId !== null) {
      const banks = await client.fetchQuery(banksQuery)
      if (banks.some((bank) => bank.id === bankId && bank.readyCount > 0)) return `/test/new?bankId=${bankId}`
    }
  } catch {
    // Setup says what's wrong if it can't load either.
  }
  return '/test/new'
}

export function useStartATest() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const asking = useRef(false)
  /** False once the page with the button is gone, so a slow answer doesn't pull the student back. */
  const here = useRef(true)

  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])

  return async () => {
    if (asking.current) return
    asking.current = true
    try {
      const path = await setupPath(client)
      if (here.current) await navigate(path)
    } finally {
      asking.current = false
    }
  }
}
