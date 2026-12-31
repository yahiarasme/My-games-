/**
 * Cloudflare Turnstile for the places Supabase checks CAPTCHA: anonymous guest
 * sign-in and the admin's email + password login (Google sign-in is not checked).
 *
 * Everything here is a no-op until VITE_TURNSTILE_SITE_KEY is set in the build, so
 * the app keeps working while CAPTCHA is off in the Supabase dashboard. Order when
 * turning it on: set the key and deploy, then enable CAPTCHA in Supabase.
 */
const SITE_KEY = (import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined)?.trim() || ''
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
const TIMEOUT_MS = 30_000

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string
  remove(id: string): void
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

export const turnstileEnabled = SITE_KEY !== ''

let scriptPromise: Promise<TurnstileApi> | null = null

function loadScript(): Promise<TurnstileApi> {
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    if (window.turnstile) return resolve(window.turnstile)
    const s = document.createElement('script')
    s.src = SCRIPT_SRC
    s.async = true
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('captcha_failed')))
    s.onerror = () => reject(new Error('captcha_failed'))
    document.head.appendChild(s)
  }).catch((err) => {
    scriptPromise = null
    throw err
  })
  return scriptPromise
}

/**
 * A fresh single-use token, or undefined when Turnstile is not configured.
 * The widget stays invisible unless Cloudflare needs the person to tap, then it
 * shows in a small box at the bottom of the screen.
 */
export async function getCaptchaToken(): Promise<string | undefined> {
  if (!turnstileEnabled) return undefined
  try {
    return await fetchToken()
  } catch {
    // The widget could not run (blocked script, automated browser, timeout). Sign in without a
    // token: if the server requires one it answers with a captcha error that we show, and if
    // CAPTCHA is off in Supabase the guest still gets in.
    return undefined
  }
}

async function fetchToken(): Promise<string> {
  const api = await loadScript()
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483647;'
  document.body.appendChild(box)
  let widgetId: string | null = null
  try {
    return await new Promise<string>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('captcha_failed')), TIMEOUT_MS)
      const done = (fn: () => void) => { window.clearTimeout(timer); fn() }
      widgetId = api.render(box, {
        sitekey: SITE_KEY,
        appearance: 'interaction-only',
        retry: 'auto',
        callback: (token: string) => done(() => resolve(token)),
        'error-callback': () => done(() => reject(new Error('captcha_failed'))),
        'timeout-callback': () => done(() => reject(new Error('captcha_failed'))),
      })
    })
  } finally {
    if (widgetId) api.remove(widgetId)
    box.remove()
  }
}
