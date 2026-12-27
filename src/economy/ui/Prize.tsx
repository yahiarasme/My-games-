import { useEffect, useRef, useState, type ReactNode } from 'react'
import compactCoin from './coin/export/fakka-small.svg'
import './prize.css'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Coins leave the balance and land on the item. They fly in the top layer, above the open sheet. */
function throwCoins(target: HTMLElement) {
  const chip = document.querySelector('[data-balance]')
  const layer = document.createElement('div')
  if (!chip || !('showPopover' in layer)) return () => {}
  const a = chip.getBoundingClientRect(), b = target.getBoundingClientRect()
  layer.className = 'coin-flight'
  layer.popover = 'manual'
  layer.setAttribute('aria-hidden', 'true')
  document.body.append(layer)
  layer.showPopover()
  // The balance may be scrolled away; the coins then come in from the top edge.
  const x0 = a.left + a.width / 2 - 13, y0 = Math.max(-30, a.top + a.height / 2 - 13)
  const x1 = b.left + b.width / 2 - 13, y1 = b.top + b.height / 2 - 13
  for (let i = 0; i < 5; i++) {
    const coin = new Image(26, 26)
    coin.src = compactCoin
    coin.alt = ''
    layer.append(coin)
    coin.animate([
      { transform: `translate(${x0}px, ${y0}px) scale(.6)`, opacity: 0 },
      { transform: `translate(${x0 + (i % 2 ? 34 : -22)}px, ${y0 + 70 + i * 6}px) scale(1.1)`, opacity: 1, offset: 0.35, easing: 'cubic-bezier(.5, 0, .8, .6)' },
      { transform: `translate(${x1 + ((i % 3) - 1) * 18}px, ${y1}px) scale(.5)`, opacity: 1, offset: 0.97 },
      { transform: `translate(${x1}px, ${y1}px) scale(.3)`, opacity: 0 },
    ], { duration: 620, delay: i * 40, easing: 'ease-out', fill: 'both' })
  }
  const end = setTimeout(() => layer.remove(), 900)
  return () => { clearTimeout(end); layer.remove() }
}

/** A purchase the server has confirmed: coins land, then the item bursts. `rays` is off where the item brings its own. */
export function Prize({ paid, rays = true, children }: { paid: boolean; rays?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [moves] = useState(() => !still())
  useEffect(() => (paid && moves && ref.current ? throwCoins(ref.current) : undefined), [paid, moves])
  return (
    <div ref={ref} className="prize relative grid w-full place-items-center" data-paid={paid || undefined}>
      {moves && rays && Array.from({ length: 12 }, (_, i) => (
        <i key={i} aria-hidden="true" style={{ transform: `rotate(${i * 30}deg)`, color: ['#ff512d', '#ffbe16', '#159aab'][i % 3] }} />
      ))}
      <div className={'grid w-full place-items-center' + (rays ? ' prize-pop' : '')}>{children}</div>
    </div>
  )
}

/** Counts down when Fakka is spent. Any other change, including the first load, shows at once. */
export function useSpending(balance: number) {
  const [shown, setShown] = useState(balance)
  const last = useRef(balance)
  useEffect(() => {
    const from = last.current
    last.current = balance
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = balance < from && Number.isFinite(from) && !still() ? Math.min(1, Math.max(0, now - start) / 650) : 1
      setShown(t === 1 ? balance : Math.round(from - (from - balance) * (1 - (1 - t) ** 3)))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => cancelAnimationFrame(frame)
  }, [balance])
  return shown
}
