import { onNavigate, routeNow } from './router'

/**
 * An open tab keeps the code it started with, while names and prices come fresh from the server. After a release
 * that leaves new items in an old look, so a tab that is between things moves itself to the new build.
 */
const entryOf = (html: string) => html.match(/assets\/main-[\w-]+\.js/)?.[0]
const QUIET = new Set(['home', 'shop', 'inventory', 'profile', 'profile-games'])
const TRIED = 'fresh-build'
const GAP = 60_000

/** Nothing typed, no sheet open, and not in a room. */
const idle = () => QUIET.has(routeNow().name) && !document.querySelector('dialog[open]')
  && ![...document.querySelectorAll<HTMLInputElement>('input, textarea')].some(i => i === document.activeElement || i.value !== i.defaultValue)

export function watchForNewBuild() {
  const mine = entryOf([...document.scripts].map(s => s.src).join(' '))
  if (!mine) return // the dev server has no built entry
  let checkedAt = Date.now()
  const check = async () => {
    if (document.visibilityState !== 'visible' || Date.now() - checkedAt < GAP || !idle()) return
    checkedAt = Date.now()
    try {
      const r = await fetch(import.meta.env.BASE_URL, { cache: 'no-store' })
      const live = r.ok ? entryOf(await r.text()) : undefined
      // Once per build: if a reload still brings the old page, do not go round in circles.
      if (!live || live === mine || sessionStorage.getItem(TRIED) === live || !idle()) return
      sessionStorage.setItem(TRIED, live)
      location.reload()
    } catch { /* offline: the next visit asks again */ }
  }
  document.addEventListener('visibilitychange', check)
  onNavigate(check)
}
