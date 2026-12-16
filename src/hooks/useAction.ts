import { useCallback, useState } from 'react'
import { errorMessage } from '@/lib/errors'

/** Runs a server action once at a time, exposes busy/error, then refreshes state. */
export function useAction(after?: () => Promise<void> | void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      if (busy) return
      setBusy(true)
      setError(null)
      try {
        await fn()
      } catch (err) {
        setError(errorMessage(err))
      } finally {
        setBusy(false)
        await after?.()
      }
    },
    [busy, after],
  )

  return { busy, error, run }
}
