import { useCallback, useEffect, useRef } from 'react'
import { api } from '@/lib/api'
import type { IncidentKind } from '@/lib/types'

/**
 * Advisory integrity signals while a player can still answer (plan.md §7).
 * Leaving the page is reported as it happens; if that request can't get out of a hidden
 * tab, it is retried when the player comes back. Nothing here blocks or delays answering.
 */
export function useIntegrity(roundId: string, active: boolean) {
  const pending = useRef(false)
  const send = useCallback((kind: IncidentKind) => {
    api.reportIncident(roundId, kind).then(
      () => { if (kind === 'left') pending.current = false },
      () => { if (kind === 'left') pending.current = true },
    )
  }, [roundId])

  useEffect(() => {
    if (!active) return
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        send('left')
      } else if (pending.current) {
        send('left')
      }
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [active, send])

  return useCallback(() => { if (active) send('paste') }, [active, send])
}
