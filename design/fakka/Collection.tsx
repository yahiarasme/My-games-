import { useLayoutEffect, useRef } from 'react'
import { Coin } from './Balance'
import { digits } from './digits'

export function Collection({ before, after, play }: { before: number; after: number; play: boolean }) {
  const badge = useRef<HTMLDivElement>(null)
  const stream = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const target = badge.current!
    const source = stream.current!
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    if (!play || reduced.matches || document.hidden) return
    const a = source.getBoundingClientRect()
    const b = target.querySelector('img')!.getBoundingClientRect()
    const dx = b.left + b.width / 2 - a.left
    const dy = b.top + b.height / 2 - a.top
    const animations = Array.from(source.children, (coin, i) => {
      const spread = [18, -12, 30, 0, 12][i]
      return coin.animate([
        { transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 },
        { transform: `translate(calc(-50% + ${spread}px),-60%) scale(1.1)`, opacity: 1, offset: .18 },
        { transform: `translate(calc(-50% + ${dx * .32 + spread}px),calc(-50% + ${dy * .67}px)) rotate(24deg)`, opacity: 1, offset: .6 },
        { transform: `translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px)) scale(.66)`, opacity: 1 }
      ], { duration: 610, delay: 1240 + i * 105, easing: 'ease-in-out' })
    })
    animations.push(target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], { delay: 1820, duration: 480 }))
    animations.push(target.querySelector('bdi')!.animate([
      { opacity: 0 }, { opacity: 1 }
    ], { delay: 1850, duration: 120, fill: 'backwards' }))
    animations.push(target.querySelector('span')!.animate([
      { opacity: 1 }, { opacity: 0 }
    ], { delay: 1850, duration: 120, fill: 'backwards' }))
    const stop = () => animations.forEach(animation => animation.cancel())
    document.addEventListener('visibilitychange', stop)
    reduced.addEventListener('change', stop)
    window.addEventListener('resize', stop)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', stop)
      reduced.removeEventListener('change', stop)
      window.removeEventListener('resize', stop)
    }
  }, [play, before, after])
  return (
    <>
      <header className="flex items-center justify-between">
        <p className="font-bold text-ink-soft">مكافأة الماتش</p>
        <div ref={badge} aria-label={'رصيدك بعد المكافأة ' + digits(after) + ' فكّة'} role="status"
          className="relative flex h-11 min-w-24 items-center justify-center gap-1 rounded-full bg-ink px-3 font-bold text-white">
          <Coin />
          <div className="grid place-items-center" aria-hidden="true">
            <span className="col-start-1 row-start-1 opacity-0">{digits(before)}</span>
            <bdi className="col-start-1 row-start-1" dir="ltr">{digits(after)}</bdi>
          </div>
        </div>
      </header>
      <div ref={stream} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[122px] z-10 size-0">
        {play && [0,1,2,3,4].map(i => <div key={i} className="absolute left-0 top-0 w-7 opacity-0"><Coin size={28} /></div>)}
      </div>
    </>
  )
}
