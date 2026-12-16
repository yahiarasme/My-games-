import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && anonKey)

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'not-configured', {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'lamma-auth' },
  realtime: { params: { eventsPerSecond: 5 } },
})

let sessionPromise: Promise<void> | null = null

/**
 * Guests get a persistent anonymous Supabase session. The same session survives
 * refreshes, screen locks and app switches, so the server keeps recognising the
 * same player. Clearing site data loses it (see plan.md §6).
 */
export function ensureSession(): Promise<void> {
  sessionPromise ??= (async () => {
    const { data } = await supabase.auth.getSession()
    if (data.session) return
    const { error } = await supabase.auth.signInAnonymously()
    if (error) throw error
  })().catch((err) => {
    sessionPromise = null
    throw err
  })
  return sessionPromise
}
