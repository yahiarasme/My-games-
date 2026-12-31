import { ApiError } from './errors'
import { fingerprint, isNoise, type ErrorSource } from './errorFingerprint'
import { supabase, isConfigured } from './supabase'

export type { ErrorSource }

const MAX_PER_SESSION = 15
const sent = new Set<string>()

const build = () => /main-([\w-]+)\.js/.exec(import.meta.url)?.[1] ?? 'dev'

/** Fire and forget. Reporting an error must never cause another one, so everything here is swallowed. */
export function reportError(source: ErrorSource, error: unknown, context?: string) {
  try {
    if (!isConfigured || import.meta.env.DEV) return
    // Already reported with its function name by the api layer, or a message the player was shown on purpose.
    if (source !== 'api' && error instanceof ApiError) return
    const e = error as { message?: unknown; stack?: unknown } | null
    const message = `${context ? `${context}: ` : ''}${typeof e?.message === 'string' ? e.message : String(error)}`
    const stack = typeof e?.stack === 'string' ? e.stack : undefined
    if (isNoise(message, stack) || (typeof navigator !== 'undefined' && !navigator.onLine)) return
    const print = fingerprint(source, message, stack)
    if (sent.has(print) || sent.size >= MAX_PER_SESSION) return
    sent.add(print)
    void Promise.resolve(supabase.rpc('log_client_error', {
      p_fingerprint: print, p_source: source, p_message: message, p_stack: stack ?? null,
      p_route: window.location.pathname, p_build: build(), p_user_agent: navigator.userAgent,
    })).catch(() => {})
  } catch { /* never throw from the error reporter */ }
}

export function watchForErrors() {
  window.addEventListener('error', (ev) => reportError('window', ev.error ?? ev.message))
  window.addEventListener('unhandledrejection', (ev) => reportError('promise', ev.reason))
}
