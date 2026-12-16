/**
 * Estimates the offset between this device's clock and the server clock from
 * snapshot round-trips. Countdown rendering uses server time; the server still
 * decides deadlines (plan.md §5).
 */
let offsetMs = 0
let bestRtt = Number.POSITIVE_INFINITY
let sampledAt = 0

export function recordServerTime(serverNowIso: string, sentAt: number, receivedAt: number) {
  const rtt = receivedAt - sentAt
  const serverNow = Date.parse(serverNowIso)
  if (!Number.isFinite(serverNow) || rtt < 0) return
  // Prefer low-latency samples, but let the estimate refresh after a minute.
  const stale = receivedAt - sampledAt > 60_000
  if (rtt <= bestRtt || stale) {
    offsetMs = serverNow - (sentAt + rtt / 2)
    bestRtt = rtt
    sampledAt = receivedAt
  }
}

export function serverNow(): number {
  return Date.now() + offsetMs
}
