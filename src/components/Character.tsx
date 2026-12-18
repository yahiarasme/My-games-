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
function Donkey({ src }: { src: string }) {
  const key = useId()
  return (
    <svg viewBox="0 0 256 256">
      <defs>
        <image id={key} href={src} width="256" height="256"/>
        <clipPath id={key+'left'}><path d="M35 10H110V92L95 115H35Z"/></clipPath>
        <clipPath id={key+'right'}><path d="M128 9H210V109H154L137 93 147 90 138 82 144 75 129 68Z"/></clipPath>
        <clipPath id={key+'face'}><path d="M0 117H72L94 108 105 91 107 59H131L132 68 144 75 138 82 147 90 137 93 155 103 166 112H256V256H0Z"/></clipPath>
      </defs>
      <g className="ear-a"><use href={'#'+key} clipPath={'url(#'+key+'left)'}/></g>
      <g className="ear-b"><use href={'#'+key} clipPath={'url(#'+key+'right)'}/></g>
      <use href={'#'+key} clipPath={'url(#'+key+'face)'}/>
      <path className="tooth" d="M191 166Q193 182 208 183Q193 186 191 201Q189 186 174 183Q189 181 191 166Z" fill="white" stroke="#f6ad26" strokeWidth="3"/>
    </svg>
  )
}

export function Character({ id, play = false, className = '' }: {
  id: AvatarId; play?: boolean; className?: string
}) {
  const src = avatarUrl(id)!
  return (
    <span aria-hidden className={'character ' + className} data-actor={id} data-play={play || undefined}>
      <span className="actor-body">
        <img src={src} alt="" draggable={false} />
        {play && id === 'donkey' && <Donkey src={src} />}
        {play && id === 'fan' && <Fan src={src} />}
        {play && id === 'cat' && <Cat src={src} />}
        {play && id !== 'cat' && id !== 'fan' && id !== 'donkey' && (
          <svg viewBox="0 0 100 100" fill="none" stroke="#142343" strokeWidth="3" strokeLinecap="round">
            {id === 'slipper' && <path className="smack" stroke="#fa542e" strokeWidth="4" d="M28 43 14 35M27 51H8M28 59 14 66M74 43 87 35M75 51H94M74 59 87 66"/>}
            {id === 'tuktuk' && <>
              <g className="beep" stroke="#ffae00" strokeWidth="2.5">
                <circle cx="18" cy="62" r="5" fill="#fff"/>
                <circle cx="54" cy="62" r="5" fill="#fff"/>
                <path d="M8 55 3 51M7 63H1M9 70 4 74M65 56 71 52M66 63H74M64 70 69 74"/>
              </g>
              <path className="dust" fill="#fffdf6" strokeWidth="1.6" d="M84 86q0-6 6-5c1-10 15-7 13 1q9 4 0 9H87q-6 0-3-5Z"/>
            </>}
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
            {id === 'camel' && <>
              <g className="camel-eye">
                <path fill="#ffc47c" stroke="none" d="M35 41L52 36 53 46Q42 54 35 41"/>
                <path d="M37 44Q44 39 50 41"/>
              </g>
              <path className="camel-shine" fill="#ffd451" strokeWidth="1.3" d="M89 41Q90 52 99 53Q90 54 89 64Q88 54 79 53Q88 52 89 41Z"/>
            </>}
            {id === 'mango' && <>
              <g fill="#79dfff" strokeWidth="1.6" className="laugh-left">
                <path d="M38 56Q25 56 27 62C30 68 36 61 38 56Z"/>
              </g>
              <g fill="#79dfff" strokeWidth="1.6" className="laugh-right">
                <path d="M68 51Q81 50 80 56C78 63 70 56 68 51Z"/>
              </g>
            </>}
            {id === 'eggplant' && <>
              <g className="groom-rev" stroke="#ff512d" strokeWidth="2">
                <path d="M91 63l6-3M92 69h7M91 75l6 3"/>
              </g>
              <g className="groom-exhaust" fill="#fff1d6" strokeWidth="1.5">
                <path d="M84 82q-1-4 3-5 3-5 7-2 5-1 5 4 5 2 1 5H88q-4 0-4-2Z"/>
              </g>
            </>}
            {id === 'gas' && <>
              <g className="muscle-left"><image href={src} width="100" height="100" style={{clipPath:'inset(39% 73% 31% 0)'}}/></g>
              <g className="muscle-right"><image href={src} width="100" height="100" style={{clipPath:'inset(39% 0 31% 73%)'}}/></g>
              <image href={src} width="100" height="100" style={{clipPath:'polygon(0 0,100% 0,100% 39%,74% 39%,74% 69%,100% 69%,100% 100%,0 100%,0 69%,26% 69%,26% 39%,0 39%)'}}/>
              <path className="power-lines" d="M9 29 3 22M17 26 15 17M91 29 97 22M83 26 85 17" stroke="#ff8c16"/>
            </>}
            {id === 'koshari' && <>
              <g fill="#ffbb43" strokeWidth="1.8">
                <circle className="pea-a" cx="34" cy="33" r="4.3"/>
                <circle className="pea-b" cx="68" cy="32" r="4"/>
                <path className="pasta" strokeWidth="2" d="M43 24q9 5 13-3l5 3q-5 13-20 6Z"/>
              </g>
              <path className="chef-flourish" d="M14 31q-6-2-8-7m76 6q6-2 8-7" stroke="#f57228"/>
            </>}
            {id === 'pyramid' && <>
              <path className="sun-rays" d="M52 8V1M39 13 34 6M65 13 70 6M30 23 22 19M74 23 82 19" stroke="#f49a14"/>
              <path className="lens-flash" fill="white" stroke="none" d="M32 47h11l-8 9q-4-1-5-6Z M52 47h11l-8 9q-4-1-5-6Z"/>
              <path className="lens-star" fill="white" stroke="#f7ac21" strokeWidth="1.3" d="M67 34Q68 45 77 46Q68 47 67 57Q66 47 57 46Q66 45 67 34Z"/>
            </>}
            {id === 'bean' && <circle className="bubblegum" cx="77" cy="70" r="11" fill="#f87890" strokeWidth="2"/>}
          </svg>
        )}
      </span>
      {play && id === 'jug' && (
        <svg className="jug-drip" viewBox="0 0 256 256" fill="none">
          <g className="water-drop">
            <path d="M19 88C18 100 6 108 6 118a13 13 0 0 0 26 0c0-10-12-18-13-29Z" fill="#62caff" stroke="#142343" strokeWidth="4" />
            <path d="M12 118l3-6" stroke="white" strokeWidth="4" strokeLinecap="round" />
          </g>
          <ellipse className="water-ring" cx="20" cy="228" rx="16" ry="4" stroke="#329fdc" strokeWidth="3"/>
          <path className="water-splash" d="M16 223q-3-10-12-10m21 10q4-12 13-12m-18 5-1-13" stroke="#319ddc" strokeWidth="6" strokeLinecap="round" />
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
