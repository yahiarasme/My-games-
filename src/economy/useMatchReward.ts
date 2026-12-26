import { useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import type { MatchReward } from './types'

/** Seconds between bounded re-reads while the server has not settled the match yet. */
const RETRY_S = [5, 10, 20, 30, 60, 60]

/**
 * Confirmed reward for the room's latest finished match. Never invents amounts: shows only what the
 * server settled. `pending` is retried a few times (the delivery worker runs about once a minute),
 * and again when the tab becomes visible.
 */
export function useMatchReward(roomId: string, enabled: boolean): MatchReward | null {
  const [reward, setReward] = useState<MatchReward | null>(null)
  const tries = useRef(0)
  useEffect(() => {
    if (!enabled) return
    let alive = true
    let timer: number | undefined
    const read = async () => {
      try {
        const r = await api.matchReward(roomId)
        if (!alive) return
        setReward(r)
        if (r.state === 'pending' && tries.current < RETRY_S.length) timer = window.setTimeout(read, RETRY_S[tries.current++] * 1000)
      } catch {
        // Stay quiet: the receipt is also in the wallet history.
      }
    }
    const onVisible = () => { if (!document.hidden) { window.clearTimeout(timer); void read() } }
    void read()
    document.addEventListener('visibilitychange', onVisible)
    return () => { alive = false; window.clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible) }
  }, [roomId, enabled])
  return reward
}
