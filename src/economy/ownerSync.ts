import { useSyncExternalStore } from 'react'
import { ensureSession, supabase } from '@/lib/supabase'

/**
 * Ordering and identity rules shared by every client mirror of the player's own Fakka data
 * (balance, wallet history, catalog, equipped frame). The server owns all of it, so the only job
 * here is to never show an older answer over a newer one, or one account's answer to another.
 *
 * - Everything belongs to the signed-in auth user. A change of user clears every mirror at once and
 *   whatever is still in flight for the previous user is dropped. Linking Google keeps the same user.
 * - Writes run one at a time. Their response is the newest known state when it arrives.
 * - A read that overlapped a write may have been answered before it, so it is thrown away and repeated.
 * - Reads that overlap each other apply in the order they were sent.
 */
let owner: string | null | undefined // undefined: session not read yet, null: signed out
let identity = 0
let writes = 0
let tail: Promise<unknown> = Promise.resolve()
let clock = 0
let lastWrite = 0
let balance: { value: number; at: number } | null = null

const resets = new Set<() => void>()
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

export function setOwner(next: string | null) {
  if (next === owner) return
  owner = next
  identity++
  balance = null
  resets.forEach(r => r())
  emit()
}
supabase.auth.onAuthStateChange((_event, session) => setOwner(session?.user.id ?? null))

/** Registers a mirror's own cleanup for when the signed-in user changes. */
export const onOwnerChange = (reset: () => void) => { resets.add(reset) }

const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l) } }
export const getOwner = () => owner
export const useOwner = () => useSyncExternalStore(subscribe, getOwner)

async function confirmOwner() {
  await ensureSession()
  const { data, error } = await supabase.auth.getSession()
  if (error) throw error
  setOwner(data.session?.user.id ?? null)
}

/** Newest confirmed balance, whichever RPC reported it. */
export const getBalance = () => balance?.value ?? null
export const useBalance = () => useSyncExternalStore(subscribe, getBalance)
export function confirmBalance(value: number, at: number) {
  if (balance && at < balance.at) return
  balance = { value, at }
  emit()
}

/** `at` orders results: a larger one was asked for later. */
export interface Confirmed<T> { value: T; at: number }

/** Null means the signed-in user changed, so the answer is nobody's business any more. */
export async function ownerRead<T>(fetch: () => Promise<T>): Promise<Confirmed<T> | null> {
  await confirmOwner()
  const mine = identity
  for (;;) {
    while (writes) await tail
    if (mine !== identity) return null
    const at = ++clock
    const overtaken = () => writes > 0 || lastWrite > at
    try {
      const value = await fetch()
      if (mine !== identity) return null
      if (!overtaken()) return { value, at }
    } catch (e) {
      if (mine !== identity) return null
      if (!overtaken()) throw e
    }
  }
}

/** `apply` runs before any later read or write can start. Null means the user changed. */
export function ownerWrite<T>(send: () => Promise<T>, apply: (r: Confirmed<T>) => void): Promise<Confirmed<T> | null> {
  const mine = identity
  writes++
  const job = tail.then(async () => {
    try {
      await confirmOwner()
      if (mine !== identity) return null
      const value = await send()
      if (mine !== identity) return null
      const done = { value, at: ++clock }
      apply(done)
      return done
    } catch (e) {
      if (mine !== identity) return null
      throw e
    } finally {
      lastWrite = ++clock
      writes--
    }
  })
  tail = job.catch(() => {})
  return job
}
