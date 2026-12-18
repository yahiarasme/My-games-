import { useEffect, useId, useState } from 'react'
import { avatarUrl, type AvatarId } from '@/lib/identity'
import './character.css'

// Match the source art in its native 256px coordinate space.
function Fan({ src }: { src: string }) {
  const key = useId()
  return (
    <svg viewBox="0 0 256 256" className="fan-parts">
      <defs>
        <clipPath id={key + 'mount'}>
          <path d="M70 15H163V78H130V103L143 116H96L105 100V78H70Z" />
        </clipPath>
        <clipPath id={key + 'hub'}><ellipse cx="122" cy="151" rx="47" ry="38" /></clipPath>
      </defs>
      <image href={src} width="256" height="256" clipPath={`url(#${key}mount)`} />
      <g className="rotor" fill="#ffe8ca" stroke="#142343" strokeWidth="5" strokeLinejoin="round">
        {[0, 120, 240].map(angle => (
          <g key={angle} transform={`rotate(${angle} 122 151)`}>
            <path d="M132 131L199 87C229 69 253 113 220 128L146 158Z" />
            <path d="M182 133L217 117" strokeWidth="3" strokeLinecap="round" />
          </g>
        ))}
      </g>
      <ellipse cx="122" cy="151" rx="45" ry="36" fill="#ffe8ca" />
      <image href={src} width="256" height="256" clipPath={`url(#${key}hub)`} />
    </svg>
  )
}

function Cat({ src }: { src: string }) {
  const key = useId()
  return (
    <svg className="cat-parts" viewBox="0 0 256 256">
      <defs>
        <clipPath id={key + 'ear'}><path d="M12 10H104V73Q61 87 34 128H12Z" /></clipPath>
        <clipPath id={key + 'head'}><path d="M0 170Q22 94 100 64V0H256V256H0Z" /></clipPath>
      </defs>
      <g className="cat-ear"><image href={src} width="256" height="256" clipPath={`url(#${key}ear)`} /></g>
      <image href={src} width="256" height="256" clipPath={`url(#${key}head)`} />
      <g className="cat-blink" fill="#dfaa6d">
        <path d="M60 124L135 122Q133 165 87 160Q62 151 60 124M152 122L213 116Q215 155 182 155Q157 152 152 122" />
        <path d="M65 132Q96 155 127 131M158 130Q184 150 207 126" fill="none" stroke="#142343" strokeWidth="6" strokeLinecap="round" />
      </g>
    </svg>
  )
}

// Local details are positioned in the avatar's 100 × 100 coordinate space.
export function Character({ id, play = false, className = '' }: {
  id: AvatarId; play?: boolean; className?: string
}) {
  const src = avatarUrl(id)!
  return (
    <span aria-hidden className={'character ' + className} data-actor={id} data-play={play || undefined}>
      <span className="actor-body">
        <img src={src} alt="" draggable={false} />
        {play && id === 'fan' && <Fan src={src} />}
        {play && id === 'cat' && <Cat src={src} />}
        {play && id !== 'cat' && id !== 'fan' && (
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
            {id === 'eggplant' && <g className="wink"><ellipse cx="69" cy="55" rx="9" ry="7" fill="#942c67" stroke="none"/><path d="M61 56q7-6 14-3"/></g>}
            {id === 'pyramid' && <image className="shades" href={src} width="100" height="100" style={{clipPath:'polygon(24% 46%,67% 46%,66% 59%,25% 59%)'}}/>}
            {id === 'bean' && <circle className="bubblegum" cx="77" cy="70" r="11" fill="#f87890" strokeWidth="2"/>}
          </svg>
        )}
      </span>
      {play && id === 'jug' && (
        <svg className="jug-drip" viewBox="0 0 256 256" fill="none">
          <g className="water-drop">
            <path d="M19 89C18 100 6 108 6 118a13 13 0 0 0 26 0c0-10-12-18-13-29Z" fill="#62caff" stroke="#142343" strokeWidth="4" />
            <path d="M12 118l3-6" stroke="white" strokeWidth="4" strokeLinecap="round" />
          </g>
          <path className="water-splash" d="M16 223l-12-10m21 10 10-14m-16 9-3-17" stroke="#319ddc" strokeWidth="6" strokeLinecap="round" />
        </svg>
      )}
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
