import { createClient } from '@supabase/supabase-js'
import { getCaptchaToken } from './turnstile'
import { mirroredAuthStorage } from './legacyStorage'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const isConfigured = Boolean(url && anonKey)

// Capture provider errors before the SDK clears OAuth callback parameters.
const callbackParams = new URLSearchParams(window.location.hash.slice(1) || window.location.search)
export const oauthCallbackError = callbackParams.get('error_code') || callbackParams.get('error')

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'not-configured', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, storageKey: 'qeshta-auth', storage: mirroredAuthStorage('qeshta-', 'lamma-') },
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
    const { data, error: sessionError } = await supabase.auth.getSession()
    if (sessionError) throw sessionError
    if (data.session) return
    const captchaToken = await getCaptchaToken()
    const { error } = await supabase.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined)
    if (error) throw error
  })().finally(() => { sessionPromise = null })
  return sessionPromise
}

/** Existing guest profiles link in place; never sign them into a different user. */
export async function authenticateGoogle(link: boolean) {
  const redirectTo = window.location.origin + window.location.pathname
  const result = link
    ? await supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo } })
    : await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } })
  if (result.error) throw result.error
}
