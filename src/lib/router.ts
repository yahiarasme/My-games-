import { useSyncExternalStore } from 'react'

export type Route = { name: 'home' | 'host' | 'join' } | { name: 'room'; code: string; settings: boolean } | { name: 'admin' }

/** App base path: '/' locally, '/My-games-/' on GitHub Pages (set by VITE_BASE at build time). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

const withBase = (path: string) => `${BASE}${path.startsWith('/') ? path : `/${path}`}`
const stripBase = (pathname: string) =>
  BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname

function parse(): Route {
  const path = stripBase(window.location.pathname)
  // GitHub Pages serves the real index (HTTP 200) for query-based invitations.
  if (path === '/' || path === '/index.html') {
    const params = new URLSearchParams(window.location.search)
    const code = params.get('room')?.trim()
    if (code && /^[a-z0-9]{6}$/i.test(code)) {
      return { name: 'room', code: code.toUpperCase(), settings: params.get('view') === 'settings' }
    }
  }
  if (/^\/admin\/?$/.test(path)) return { name: 'admin' }
  if (path === '/host') return { name: 'host' }
  if (path === '/join') return { name: 'join' }
  const m = path.match(/^\/r\/([A-Za-z0-9]{6})(\/settings)?\/?$/)
  if (m) return { name: 'room', code: m[1].toUpperCase(), settings: !!m[2] }
  return { name: 'home' }
}

const listeners = new Set<() => void>()
let current = parse()

window.addEventListener('popstate', () => {
  current = parse()
  listeners.forEach((l) => l())
})

/** `path` is app-relative ('/', '/?room=ABC234'); the base path is added here. */
export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const full = withBase(path)
  if (opts.replace) window.history.replaceState(null, '', full)
  else window.history.pushState(null, '', full)
  current = parse()
  listeners.forEach((l) => l())
  window.scrollTo(0, 0)
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

export const roomPath = (code: string, settings = false) =>
  `/?room=${encodeURIComponent(code)}${settings ? '&view=settings' : ''}`
export const roomUrl = (code: string) => `${window.location.origin}${withBase(roomPath(code))}`
