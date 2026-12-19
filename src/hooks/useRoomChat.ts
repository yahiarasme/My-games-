import { useCallback, useEffect, useRef, useState } from 'react'
import { api } from '@/lib/api'
import { errorMessage, toApiError } from '@/lib/errors'
import { supabase } from '@/lib/supabase'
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

/**
 * Room chat (plan.md §8). Chat does not move the room's state_version, so it has its own
 * Realtime listener on the rooms row (chat_version) plus the same fallbacks as useRoom:
 * refetch on subscribe, focus, online and page show, and poll when Realtime is down.
 * Each fetch returns the latest 60 visible messages, so deletes and reconnects need no merging.
 */
export function useRoomChat(roomId: string, phaseKey: string) {
  const [chat, setChat] = useState<ChatState | null>(null)
  const [pending, setPending] = useState<PendingMessage[]>([])
  const version = useRef(-1)
  const inflight = useRef<Promise<void> | null>(null)
  const queued = useRef(false)
  const lastFetchAt = useRef(0)
  const realtimeOk = useRef(false)
  const alive = useRef(true)

  const refresh = useCallback((): Promise<void> => {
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
    void refresh()
    return () => { alive.current = false }
  }, [refresh])

  // Phase changes open and close the chat; the room snapshot already told us one happened.
  useEffect(() => { void refresh() }, [phaseKey, refresh])

  useEffect(() => {
    const channel = supabase.channel(`chat:${roomId}`)
    channel
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `id=eq.${roomId}` }, (payload) => {
        const next = Number((payload.new as { chat_version?: number }).chat_version)
        if (Number.isFinite(next) && next > version.current) void refresh()
      })
      .subscribe((status) => {
        realtimeOk.current = status === 'SUBSCRIBED'
        if (status === 'SUBSCRIBED') void refresh()
      })
    return () => {
      realtimeOk.current = false
      void supabase.removeChannel(channel)
    }
  }, [roomId, refresh])

  useEffect(() => {
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'hidden') return
      if (!realtimeOk.current || Date.now() - lastFetchAt.current > SAFETY_POLL_MS) void refresh()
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
