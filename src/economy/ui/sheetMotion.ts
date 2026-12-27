import { flushSync } from 'react-dom'
import './sheetMotion.css'

/** Bottom sheets rise on open through the `sheet-up` class. These helpers cover what CSS alone cannot. */
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const leaving = new WeakSet<HTMLDialogElement>()
let landFlight: (() => void) | null = null

/** Slide the sheet down, then run `then`, which does the actual closing. A second call while leaving does nothing. */
export function slideAway(dialog: HTMLDialogElement | null, then: () => void) {
  if (!dialog?.open || still()) return then()
  if (leaving.has(dialog)) return
  leaving.add(dialog)
  landFlight?.()
  dialog.style.pointerEvents = 'none'
  const timing = { duration: 220, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'forwards' } as const
  const slide = dialog.animate({ transform: ['none', 'translateY(100%)'] }, timing)
  const fade = dialog.animate({ opacity: [1, 0] }, { ...timing, pseudoElement: '::backdrop' })
  slide.onfinish = () => {
    leaving.delete(dialog)
    // Really closed before the animation lets go, or the sheet would flash back for a frame.
    flushSync(then)
    dialog.style.pointerEvents = ''
    slide.cancel()
    fade.cancel()
  }
}

/** One sheet hands over to another: keep the dimmed page steady instead of fading it in again. */
export function handOver() {
  const root = document.documentElement
  root.dataset.sheetSwap = ''
  setTimeout(() => { delete root.dataset.sheetSwap }, 500)
}

/**
 * The tapped item travels from its card (`data-item-art`) to its place in the sheet (`data-sheet-art`).
 * The copy flies in the top layer, above the modal; without popover support the item simply rises with the sheet.
 */
export function flyIn(dialog: HTMLDialogElement, id: string) {
  const card = [...document.querySelectorAll<HTMLElement>('[data-item-art]')].find(el => el.dataset.itemArt === id && !el.closest('[inert]'))
  const spot = dialog.querySelector<HTMLElement>('[data-sheet-art]')
  if (!card || !spot || still() || !('showPopover' in spot)) return
  const a = card.getBoundingClientRect(), b = spot.getBoundingClientRect(), sheet = dialog.getBoundingClientRect()
  if (!a.width || !b.width || a.bottom < 0 || a.top > innerHeight) return
  // The sheet has just started below the screen. Aim at where it will rest, not where it is now.
  const top = b.top - sheet.top + innerHeight - sheet.height
  const copy = spot.cloneNode(true) as HTMLElement
  delete copy.dataset.sheetArt
  copy.setAttribute('aria-hidden', 'true')
  copy.setAttribute('popover', 'manual')
  copy.classList.add('sheet-flight')
  Object.assign(copy.style, { left: b.left + 'px', top: top + 'px', width: b.width + 'px', height: b.height + 'px' })
  landFlight?.()
  document.body.append(copy)
  copy.showPopover()
  card.style.visibility = spot.style.visibility = 'hidden'
  const scale = a.height / b.height
  const x = a.left + a.width / 2 - (b.left + b.width / 2), y = a.top + a.height / 2 - (top + b.height / 2)
  const trip = copy.animate({ transform: [`translate(${x}px, ${y}px) scale(${scale})`, 'none'] },
    { duration: 380, easing: 'cubic-bezier(.32, .72, 0, 1)' })
  const land = () => {
    if (landFlight === land) landFlight = null
    trip.onfinish = null
    copy.remove()
    card.style.visibility = spot.style.visibility = ''
  }
  landFlight = land
  trip.onfinish = land
}
