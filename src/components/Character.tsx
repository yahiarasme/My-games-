import { useEffect, useState } from 'react'
import { avatarUrl, type AvatarId } from '@/lib/identity'
import './character.css'

// Local details are positioned in the avatar's 100 × 100 coordinate space.
export function Character({ id, play = false, className = '' }: {
  id: AvatarId; play?: boolean; className?: string
}) {
  const src = avatarUrl(id)!
  return (
    <span aria-hidden className={'character ' + className} data-actor={id} data-play={play || undefined}>
      <span className="actor-body">
        <img src={src} alt="" draggable={false} />
        {play && (
          <svg viewBox="0 0 100 100" fill="none" stroke="#142343" strokeWidth="3" strokeLinecap="round">
            {id === 'cream' && <>
              <g className="wink"><ellipse cx="65" cy="34" rx="12" ry="10" stroke="none" fill="#fffdf9"/><path d="M55 36Q65 29 74 33"/></g>
              <g className="brow"><path d="M53 23 Q64 7 73 16" stroke="#fffcf8" strokeWidth="8"/><path d="M54 22 Q65 9 72 16" strokeWidth="5"/></g>
              <g className="gold"><image href={src} width="100" height="100" style={{clipPath:'polygon(24% 69%,76% 69%,76% 81%,61% 89%,36% 89%,24% 81%)'}}/></g>
              <path className="glint" d="M66 69l2 5 5 2-5 2-2 5-2-5-5-2 5-2Z" stroke="white" fill="white"/>
            </>}
            {id === 'tea' && <>
              <g className="steam" stroke="#aa572c" strokeWidth="2"><path d="M41 8q-8-6 0-13t0-12M55 5q-7-5 1-12t0-13"/></g>
              <g className="moustache"><image href={src} width="100" height="100" style={{clipPath:'polygon(33% 57%,53% 50%,70% 55%,82% 50%,82% 71%,34% 69%)'}}/></g>
            </>}
            {id === 'fish' && <g className="bubbles" stroke="#2786b5"><circle cx="86" cy="38" r="5"/><circle cx="97" cy="20" r="3"/><circle cx="81" cy="12" r="2"/></g>}
            {id === 'camel' && <><path className="jaw" d="M48 59q9 10 22 4" stroke="#df8735" strokeWidth="5"/><path className="brow" d="M35 31q5-7 13-4"/></>}
            {id === 'cat' && <><g className="wink"><ellipse cx="65" cy="55" rx="10" ry="7" fill="#f2bd83" stroke="none"/><path d="M56 54q10 7 18-2"/></g><image className="ear" href={src} width="100" height="100" style={{clipPath:'polygon(13% 39%,7% 4%,42% 12%,29% 29%)'}}/></>}
            {id === 'eggplant' && <g className="wink"><ellipse cx="69" cy="55" rx="9" ry="7" fill="#942c67" stroke="none"/><path d="M61 56q7-6 14-3"/></g>}
            {id === 'pyramid' && <image className="shades" href={src} width="100" height="100" style={{clipPath:'polygon(24% 46%,67% 46%,66% 59%,25% 59%)'}}/>}
            {id === 'bean' && <circle className="bubblegum" cx="77" cy="70" r="11" fill="#f87890" strokeWidth="2"/>}
          </svg>
        )}
      </span>
    </span>
  )
}

export function Friends() {
  const [beat, setBeat] = useState({ id: '', n: 0 })
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ids = ['cream', 'tea', 'jug']
    const timers = ids.map((id, index) => {
      let timer: number
      function schedule(delay: number) {
        timer = window.setTimeout(() => {
          if (!document.hidden) setBeat(b => ({ id, n: b.n + 1 }))
          schedule(5500 + Math.random() * 4300)
        }, delay)
      }
      schedule(850 + index * 2000)
      return () => clearTimeout(timer)
    })
    return () => timers.forEach(stop => stop())
  }, [])
  return (
    <div className="friends">
      {(['tea', 'cream', 'jug'] as const).map(id => {
        const actor = <Character id={id} play={beat.id === id} key={beat.id === id ? beat.n : 0} />
        return id === 'cream'
          ? <button className="friend" key={id} type="button" aria-label="غمزة قشطة"
              onClick={() => setBeat(b => ({ id, n: b.n + 1 }))}>{actor}</button>
          : <span className="friend" key={id}>{actor}</span>
      })}
    </div>
  )
}
