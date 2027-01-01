import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { recordServerTime, serverNow } from '@/lib/clock'
import { type ApiError, toApiError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
import type { RoomSnapshot } from '@/lib/types'

export type Connection = 'connecting' | 'connected' | 'reconnecting' | 'offline'

const POLL_TICK_MS = 3_000
// Also the heartbeat for host failover: the server hands the host role on after 60 s of silence.
const SAFETY_POLL_MS = 10_000
// Sticker reactions are "soft" changes (rooms.soft_version). They are batched so a burst of them cannot queue in
// front of someone's answer: one refetch per window, with jitter so phones do not all ask at the same instant.
const SOFT_DELAY_MS = 500
const SOFT_JITTER_MS = 400

/**
 * Keeps an authoritative snapshot of one room (plan.md §6):
 *  - Realtime change on the room row → fetch a fresh snapshot.
 *  - Missed events are covered by refetching on subscribe, focus, online,
 *    page show, a deadline timer, and polling (fast when Realtime is down).
 *  - Older state versions are ignored, so out-of-order responses can't roll back.
 */
export function useRoom(code: string) {
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null)
  const [fatal, setFatal] = useState<ApiError | null>(null)
  const [connection, setConnection] = useState<Connection>('connecting')
  const [onlinePlayers, setOnlinePlayers] = useState<ReadonlySet<string>>(new Set())
  // Chat rides on the same Realtime channel (rooms.chat_version) so a phone holds one subscription, not two.
  const [chatVersion, setChatVersion] = useState(0)
  const [realtime, setRealtime] = useState(false)

  const version = useRef(0)
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const failures = useRef(0)
  const lastFetchAt = useRef(0)
  const realtimeOk = useRef(false)
  const retryTimer = useRef<number | undefined>(undefined)
  const alive = useRef(true)
  const hardSeen = useRef(0)
  const softTimer = useRef<number | undefined>(undefined)
  /** When a hard (answer, phase, score) change last arrived; chat waits for this to settle. */
  const priorityAt = useRef(0)
  const fatalRef = useRef(false)

  const refresh = useCallback((): Promise<void> => {
    if (inflight.current) {
      queued.current = true
      return inflight.current
    }
    const run = async () => {
      const sentAt = Date.now()
      try {
        const snap = await api.snapshot(code)
        if (!alive.current) return
        recordServerTime(snap.server_now, sentAt, Date.now())
        lastFetchAt.current = Date.now()
        failures.current = 0
        window.clearTimeout(retryTimer.current)
        fatalRef.current = false
        setFatal(null)
        setConnection('connected')
        if (snap.room.state_version >= version.current) {
          version.current = snap.room.state_version
          setSnapshot(snap)
        }
      } catch (e) {
        if (!alive.current) return
        const err = toApiError(e)
        if (!err.isNetwork) {
          fatalRef.current = true
          setConnection('connected')
          if (err.code === 'removed_from_room') setSnapshot(null)
          setFatal(err)
          return
        }
        failures.current += 1
        setConnection(navigator.onLine ? 'reconnecting' : 'offline')
        const backoff = Math.min(15_000, 1_000 * 2 ** (failures.current - 1)) * (0.5 + Math.random())
        window.clearTimeout(retryTimer.current)
        retryTimer.current = window.setTimeout(() => void refresh(), backoff)
      }
    }
    inflight.current = run().finally(() => {
      inflight.current = null
      if (queued.current) {
        queued.current = false
        void refresh()
      }
    })
    return inflight.current
  }, [code])

  // Initial load and reset when the room code changes.
  useEffect(() => {
    alive.current = true
    version.current = 0
    hardSeen.current = 0
    setSnapshot(null)
    setFatal(null)
    setConnection('connecting')
    void refresh()
    return () => {
      alive.current = false
      window.clearTimeout(retryTimer.current)
    }
  }, [refresh])

  const roomId = snapshot?.room.id
  const playerId = snapshot?.me.player_id

  // Realtime notifications + presence (advisory connection dots only).
  useEffect(() => {
    if (!roomId || !playerId) return
    const channel = supabase.channel(`room:${roomId}`, { config: { presence: { key: playerId } } })
    channel
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (payload) => {
        const row = payload.new as { state_version?: number; chat_version?: number }
        const chat = Number(row.chat_version)
        if (Number.isFinite(chat)) setChatVersion(v => Math.max(v, chat))
        const next = Number(row.state_version)
        const soft = Number((payload.new as { soft_version?: number }).soft_version)
        const hard = next - soft
        // Track the hard counter even when this phone is already up to date, so a later sticker is not mistaken for a hard change.
        if (next && next <= version.current) {
          if (Number.isFinite(hard)) hardSeen.current = Math.max(hardSeen.current, hard)
          return
        }
        if (!Number.isFinite(hard)) {
          void refresh() // old row shape: treat everything as hard
        } else if (hard > hardSeen.current) {
          hardSeen.current = hard
          priorityAt.current = Date.now()
          window.clearTimeout(softTimer.current)
          softTimer.current = undefined
          void refresh()
        } else if (softTimer.current === undefined) {
          softTimer.current = window.setTimeout(() => {
            softTimer.current = undefined
            void refresh()
          }, SOFT_DELAY_MS + Math.random() * SOFT_JITTER_MS)
        }
      })
      .on('presence', { event: 'sync' }, () => {
        setOnlinePlayers(new Set(Object.keys(channel.presenceState())))
      })
      .subscribe((status) => {
        realtimeOk.current = status === 'SUBSCRIBED'
        setRealtime(status === 'SUBSCRIBED')
        if (status === 'SUBSCRIBED') {
          void channel.track({ since: Date.now() })
          void refresh() // catch anything missed while (re)subscribing
        }
      })
    return () => {
      window.clearTimeout(softTimer.current)
      softTimer.current = undefined
      realtimeOk.current = false
      setRealtime(false)
      void supabase.removeChannel(channel)
    }
  }, [roomId, playerId, refresh])

  // Polling fallback and lifecycle events.
  useEffect(() => {
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || fatalRef.current) return
      const since = Date.now() - lastFetchAt.current
      if (!realtimeOk.current || since > SAFETY_POLL_MS) void refresh()
    }, POLL_TICK_MS + Math.round(Math.random() * 500))

    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    const onOnline = () => void refresh()
    const onOffline = () => setConnection('offline')
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onOnline)
    window.addEventListener('pageshow', onOnline)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onOnline)
      window.removeEventListener('pageshow', onOnline)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [refresh])

  // When the answer deadline passes, ask the server; reading reconciles the round.
  const round = snapshot?.round
  const deadlineAt = round && round.state === 'ANSWERING' ? round.deadline_at : null
  const graceMs = snapshot?.room.settings.submit_grace_ms ?? 1000
  useEffect(() => {
    if (!deadlineAt) return
    const due = Date.parse(deadlineAt) + graceMs + 400 - serverNow()
    const t = window.setTimeout(() => void refresh(), Math.max(1_000, due))
    return () => window.clearTimeout(t)
  }, [deadlineAt, graceMs, refresh, snapshot?.room.state_version])

  // Same for the final-question wager stages.
  const wagerDeadline = snapshot?.room.phase === 'WAGER' ? snapshot.wager?.deadline_at : null
  useEffect(() => {
    if (!wagerDeadline) return
    const due = Date.parse(wagerDeadline) + 400 - serverNow()
    const t = window.setTimeout(() => void refresh(), Math.max(1_000, due))
    return () => window.clearTimeout(t)
  }, [wagerDeadline, refresh, snapshot?.room.state_version])

  return { snapshot, fatal, connection, onlinePlayers, refresh, chatVersion, realtime, priorityAt }
}
