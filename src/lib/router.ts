import { useSyncExternalStore } from 'react'

export type Route = { name: 'home' } | { name: 'room'; code: string }

function parse(pathname: string): Route {
  const m = pathname.match(/^\/r\/([A-Za-z0-9]{6})\/?$/)
  if (m) return { name: 'room', code: m[1].toUpperCase() }
  return { name: 'home' }
}

const listeners = new Set<() => void>()
let current = parse(window.location.pathname)

window.addEventListener('popstate', () => {
  current = parse(window.location.pathname)
  listeners.forEach((l) => l())
})

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  if (opts.replace) window.history.replaceState(null, '', path)
  else window.history.pushState(null, '', path)
  current = parse(path)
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

export const roomPath = (code: string) => `/r/${code}`
export const roomUrl = (code: string) => `${window.location.origin}${roomPath(code)}`
