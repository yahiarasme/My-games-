import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { errorMessage, toApiError } from '@/lib/errors'
import type { ChatState } from '@/lib/types'
import { uuid } from '@/lib/uuid'

/** A message this phone sent that the server has not listed yet. */
export interface PendingMessage {
  clientId: string
  body: string
  status: 'sending' | 'failed'
  error?: string
}

const POLL_TICK_MS = 4_000
const SAFETY_POLL_MS = 30_000

/** What the room's single Realtime channel tells the chat (see useRoom). */
export interface ChatLive {
  /** Highest rooms.chat_version seen on the channel. */
  chatVersion: number
  /** True while the room channel is subscribed. */
  realtime: boolean
  /** Time of the last answer/phase change; other people's chat waits a moment after it. */
  priorityAt?: { current: number }
}

// Other people's chat is batched: one fetch per window, later still right after an answer or phase change.
const CHAT_DELAY_MS = 300
const CHAT_JITTER_MS = 400
const PRIORITY_QUIET_MS = 1_200

/**
 * Room chat (plan.md §8). Chat does not move the room's state_version; it bumps
 * rooms.chat_version, which arrives on the room's own Realtime channel (no second subscription).
 * Fallbacks as in useRoom: refetch on focus, online and page show, and poll when Realtime is down.
 * Each fetch returns the latest 60 visible messages, so deletes and reconnects need no merging.
 * `enabled` is false while the chat is not shown (a question still being answered): nothing is fetched then,
 * and everything catches up the moment it turns true. `phaseKey` should change only when the chat's
 * open/closed state can change (phase, round, whether this player has answered), not on every state bump.
 */
export function useRoomChat(roomId: string, phaseKey: string, enabled: boolean, live: ChatLive) {
  const [chat, setChat] = useState<ChatState | null>(null)
  const [pending, setPending] = useState<PendingMessage[]>([])
  const version = useRef(-1)
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const lastFetchAt = useRef(0)
  const alive = useRef(true)
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const realtimeRef = useRef(live.realtime)
  realtimeRef.current = live.realtime

  const refresh = useCallback((): Promise<void> => {
    if (!enabledRef.current) return Promise.resolve()
    if (inflight.current) {
      queued.current = true
      return inflight.current
    }
    const run = async () => {
      try {
        const next = await api.chat(roomId)
        if (!alive.current) return
        lastFetchAt.current = Date.now()
        if (next.version >= version.current) {
          version.current = next.version
          setChat(next)
        }
      } catch {
        // The room screen already reports connection and membership problems.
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
  }, [roomId])

  useEffect(() => {
    alive.current = true
    version.current = -1
    setChat(null)
    return () => { alive.current = false }
  }, [refresh])

  // Phase changes open and close the chat; the room snapshot already told us one happened.
  // Also catches up when the chat becomes visible and when the room channel (re)subscribes.
  useEffect(() => { void refresh() }, [phaseKey, enabled, live.realtime, refresh])

  // A chat message was sent or removed: the room channel carried a newer chat_version.
  const chatTimer = useRef<number | undefined>(undefined)
  const priorityRef = useRef(live.priorityAt)
  priorityRef.current = live.priorityAt
  useEffect(() => {
    if (version.current < 0 || live.chatVersion <= version.current) return
    if (chatTimer.current !== undefined) return
    const sincePriority = Date.now() - (priorityRef.current?.current ?? 0)
    const wait = CHAT_DELAY_MS + Math.random() * CHAT_JITTER_MS
      + (sincePriority < PRIORITY_QUIET_MS ? PRIORITY_QUIET_MS - sincePriority : 0)
    chatTimer.current = window.setTimeout(() => {
      chatTimer.current = undefined
      void refresh()
    }, wait)
  }, [live.chatVersion, refresh])
  useEffect(() => () => window.clearTimeout(chatTimer.current), [])

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'hidden' || !enabledRef.current) return
      if (!realtimeRef.current || Date.now() - lastFetchAt.current > SAFETY_POLL_MS) void refresh()
    }, POLL_TICK_MS + Math.round(Math.random() * 500))
    const onVisible = () => document.visibilityState === 'visible' && void refresh()
    const onOnline = () => void refresh()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onOnline)
    window.addEventListener('pageshow', onOnline)
    window.addEventListener('online', onOnline)
    return () => {
      window.clearInterval(tick)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onOnline)
      window.removeEventListener('pageshow', onOnline)
      window.removeEventListener('online', onOnline)
    }
  }, [refresh])

  /**
   * One network retry with the same client id, then the message is marked failed.
   * Nothing waits in a queue: the server refuses messages once the chat closes.
   */
  const deliver = useCallback(async (clientId: string, body: string) => {
    setPending(list => list.map(p => p.clientId === clientId ? { ...p, status: 'sending', error: undefined } : p))
    for (let attempt = 0; ; attempt++) {
      try {
        await api.sendChat(roomId, body, clientId)
        await refresh()
        setPending(list => list.filter(p => p.clientId !== clientId))
        return
      } catch (e) {
        const err = toApiError(e)
        if (err.isNetwork && attempt === 0) {
          await new Promise(r => window.setTimeout(r, 1_500))
          continue
        }
        setPending(list => list.map(p => p.clientId === clientId
          ? { ...p, status: 'failed', error: errorMessage(err) } : p))
        if (!err.isNetwork) void refresh()
        return
      }
    }
  }, [roomId, refresh])

  const send = useCallback((body: string) => {
    const clientId = uuid()
    setPending(list => [...list, { clientId, body, status: 'sending' }])
    void deliver(clientId, body)
  }, [deliver])

  const retry = useCallback((clientId: string) => {
    const p = pending.find(x => x.clientId === clientId)
    if (p) void deliver(p.clientId, p.body)
  }, [pending, deliver])

  const discard = useCallback((clientId: string) => {
    setPending(list => list.filter(p => p.clientId !== clientId))
  }, [])

  return { chat, pending, send, retry, discard, refresh }
}
