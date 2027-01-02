import { useSyncExternalStore } from 'react'

export type Route = { name: 'home' | 'host' | 'join' | 'profile' | 'profile-games' | 'profile-edit' | 'shop' | 'inventory' | 'support' } | { name: 'room'; code: string; settings: boolean } | { name: 'admin' }

/** App base path: '/' locally, '/My-games-/' on GitHub Pages (set by VITE_BASE at build time). */
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '')

const withBase = (path: string) => `${BASE}${path.startsWith('/') ? path : `/${path}`}`
const stripBase = (pathname: string) =>
  BASE && pathname.startsWith(BASE) ? pathname.slice(BASE.length) || '/' : pathname

function parse(pathname: string): Route {
  const path = stripBase(pathname)
  if (/^\/admin\/?$/.test(path)) return { name: 'admin' }
  if (path === '/profile') return { name: 'profile' }
  if (path === '/profile/games') return { name: 'profile-games' }
  if (path === '/profile/edit') return { name: 'profile-edit' }
  if (path === '/shop') return { name: 'shop' }
  if (path === '/shop/inventory') return { name: 'inventory' }
  if (path === '/support') return { name: 'support' }
  if (path === '/host') return { name: 'host' }
  if (path === '/join') return { name: 'join' }
  const m = path.match(/^\/r\/([A-Za-z0-9]{6})(\/settings)?\/?$/)
  if (m) return { name: 'room', code: m[1].toUpperCase(), settings: !!m[2] }
  return { name: 'home' }
}

const listeners = new Set<() => void>()
let current = parse(window.location.pathname)

window.addEventListener('popstate', () => {
  current = parse(window.location.pathname)
  listeners.forEach((l) => l())
})

/** `path` is app-relative ('/', '/r/ABC234'); the base path is added here. */
export function navigate(path: string, opts: { replace?: boolean } = {}) {
  const full = withBase(path)
  if (opts.replace) window.history.replaceState(null, '', full)
  else window.history.pushState(null, '', full)
  current = parse(full)
  listeners.forEach((l) => l())
  window.scrollTo(0, 0)
}

export const routeNow = () => current
export const onNavigate = (l: () => void) => { listeners.add(l) }

export function useRoute(): Route {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => current,
  )
}

export const roomPath = (code: string) => `/r/${code}`
export const roomUrl = (code: string) => `${window.location.origin}${withBase(roomPath(code))}`
