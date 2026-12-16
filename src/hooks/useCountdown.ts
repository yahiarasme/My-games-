import { useEffect, useState } from 'react'
import { serverNow } from '@/lib/clock'

/** Local countdown from a server deadline. Presentation only: no network traffic. */
export function useCountdown(deadlineIso: string | null | undefined): number {
  const deadline = deadlineIso ? Date.parse(deadlineIso) : NaN
  const [remaining, setRemaining] = useState(() => (Number.isFinite(deadline) ? Math.max(0, deadline - serverNow()) : 0))

  useEffect(() => {
    if (!Number.isFinite(deadline)) return
    const update = () => setRemaining(Math.max(0, deadline - serverNow()))
    update()
    const id = window.setInterval(update, 200)
    return () => window.clearInterval(id)
  }, [deadline])

  return remaining
}
