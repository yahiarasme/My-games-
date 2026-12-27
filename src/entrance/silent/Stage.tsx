import { memo, type ReactNode } from 'react'
import { Coat, CoatDetail, GOLD, LAMP, NIGHT, Puff, RIM } from './props'

export const BACK_PUFFS = 11
export const FRONT_PUFFS = 11
export const MOTES = 16

function Layer({ k, children }: { k?: string; children: ReactNode }) {
  return <svg className="silent-layer" data-k={k} viewBox="0 0 390 844" width="390" height="844">{children}</svg>
}

/** A sheet of darkness with one round hole in it. The hole is the searchlight. */
export const Dark = memo(function Dark({ k }: { k: string }) {
  return (
    <Layer k={k}>
      <defs>
        <radialGradient id={k + '-edge'}><stop offset=".52" stopColor={NIGHT} stopOpacity="0" /><stop offset=".8" stopColor={NIGHT} stopOpacity=".5" /><stop offset="1" stopColor={NIGHT} /></radialGradient>
        <radialGradient id={k + '-warm'}><stop stopColor={LAMP} stopOpacity=".26" /><stop offset="1" stopColor={LAMP} stopOpacity=".3" /></radialGradient>
      </defs>
      <path data-k={k + 'Hole'} fill={NIGHT} fillRule="evenodd" />
      <circle data-k={k + 'Warm'} r="100" fill={`url(#${k}-warm)`} />
      <circle data-k={k + 'Edge'} r="101" fill={`url(#${k}-edge)`} />
    </Layer>
  )
})

/** Turned-wood window: light inside, nobody home. */
function Mashrabiya({ w, h }: { w: number; h: number }) {
  return (
    <g>
      <path d={`M-8 0H${w + 8}V${h}H-8Z`} fill="#0d0b20" /><path d={`M0 8H${w}V${h - 14}H0Z`} fill="#5a3f92" />
      <path d={Array.from({ length: Math.ceil(w / 11) }, (_, i) => `M${i * 11 + 5} 8V${h - 14}`).join('') + Array.from({ length: Math.ceil((h - 22) / 11) }, (_, i) => `M0 ${i * 11 + 14}H${w}`).join('')} stroke="#17132f" strokeWidth="5" />
      <path d={`M-14 0L${w / 2} -20L${w + 14} 0ZM-14 ${h - 14}H${w + 14}L${w} ${h + 6}H0Z`} fill="#241c4a" />
    </g>
  )
}

export const Alley = memo(function Alley() {
  return (
    <Layer k="alley">
      <defs>
        <linearGradient id="sl-wall" x2="0" y2="1"><stop stopColor="#0d0b20" /><stop offset=".55" stopColor="#2a2156" /><stop offset="1" stopColor="#15112e" /></linearGradient>
        <radialGradient id="sl-door"><stop stopColor="#8a6cc9" /><stop offset=".6" stopColor="#4a3785" /><stop offset="1" stopColor="#2a2156" stopOpacity="0" /></radialGradient>
        <linearGradient id="sl-beam" x2="0" y2="1"><stop offset=".25" stopColor="#ffdc7d" stopOpacity=".72" /><stop offset=".62" stopColor="#ffab2e" stopOpacity=".34" /><stop offset="1" stopColor="#ff9d2e" stopOpacity=".1" /></linearGradient>
      </defs>
      <g data-k="wall">
        <rect x="-800" y="-400" width="2000" height="1000" fill="url(#sl-wall)" />
        {/* Far end of the alley */}
        <path d="M70 610V250Q70 130 195 118Q320 130 320 250V610Z" fill="#0b0a1c" />
        <path d="M92 610V256Q92 154 195 142Q298 154 298 256V610Z" fill="#33286a" />
        <circle cx="195" cy="380" r="170" fill="url(#sl-door)" />
        <path d="M92 256Q92 154 195 142Q298 154 298 256" fill="none" stroke="#5a48a0" strokeWidth="5" />
        <path d="M120 610V380L150 350V320H176V350L200 336V290Q214 262 228 290V336L250 354V610Z" fill="#241c4a" opacity=".85" />
        <path d="M209 290V252M205 262Q214 268 218 256" stroke="#241c4a" strokeWidth="4" fill="none" />
        <g fill="none" stroke="#3b2f74" strokeWidth="4" opacity=".7">
          {[[-60, 200], [10, 160], [336, 190], [410, 230], [352, 450], [-30, 470], [18, 520], [430, 520], [-190, 340], [540, 330], [-280, 180], [620, 190]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y}h44v18h-44M${x! + 14} ${y! + 18}v16h48`} />)}
        </g>
      </g>
      <g data-k="sides">
        <path d="M-800 -400H-10L62 240V640L-10 1200H-800ZM1190 -400H400L328 240V640L400 1200H1190Z" fill="#15112e" />
        <path d="M-10 -400L62 240V640L-10 1200M400 -400L328 240V640L400 1200" fill="none" stroke="#33286a" strokeWidth="4" />
        <g transform="translate(-34 270) skewY(8)"><Mashrabiya w={58} h={112} /></g>
        <g transform="translate(362 236) skewY(-8)"><Mashrabiya w={62} h={118} /></g>
        <g transform="translate(-210 200)"><Mashrabiya w={100} h={150} /></g><g transform="translate(500 210)"><Mashrabiya w={100} h={150} /></g>
        {/* A cat on the ledge: the only witness */}
        <g transform="translate(367 226)">
          <g data-k="tail"><path d="M20 -4Q42 6 34 30Q30 42 40 46" fill="none" stroke="#3b2f74" strokeWidth="11" strokeLinecap="round" /><path d="M20 -4Q42 6 34 30Q30 42 40 46" fill="none" stroke={NIGHT} strokeWidth="7" strokeLinecap="round" /></g>
          <path d="M-14 0Q-18 -34 2 -36Q26 -32 26 0Z" fill={NIGHT} stroke="#3b2f74" strokeWidth="2.5" />
          <g data-k="catHead"><path d="M-17 4Q-22 -10 -17 -24L-7 -15H5L15 -24Q19 -10 14 4Q0 12 -17 4Z" fill={NIGHT} stroke="#3b2f74" strokeWidth="2.5" strokeLinejoin="round" /><g data-k="catEyes" fill={LAMP}><ellipse cx="-8" cy="-5" rx="3.4" ry="3.8" /><ellipse cx="6" cy="-5" rx="3.4" ry="3.8" /></g></g>
        </g>
      </g>
      <path d="M-800 610H1190V1300H-800Z" fill="#0d0b20" />
      <path d="M-800 610H1190" stroke="#33286a" strokeWidth="4" />
      <path d="M195 610L60 900M195 610L330 900M195 610L-240 900M195 610L630 900M-800 646H1190M-800 700H1190M-800 780H1190" stroke="#1d1840" strokeWidth="4" />
      <ellipse data-k="pool" cx="195" cy="668" rx="230" ry="46" fill={LAMP} />
      {/* His shadow is bigger than he is. */}
      <g data-k="shadow" fill={NIGHT}><circle cy="-46" r="70" /><Coat /></g>
      <g data-k="beam"><path d="M150 -420H240L470 720H-80Z" fill="url(#sl-beam)" /><path d="M176 -420H214L330 720H60Z" fill="#ffe9a6" opacity=".16" /></g>
      <g fill="#fff0b8">{Array.from({ length: MOTES }, (_, i) => <circle key={i} data-k={'mote' + i} r={1.4 + (i % 3) * 0.7} />)}</g>
      {/* The café table he walks past. The glass knows how heavy he is. */}
      <g data-k="table" strokeLinejoin="round" strokeLinecap="round" stroke={NIGHT} strokeWidth="5">
        <path d="M0 0V150M-30 154L0 128L30 154" stroke="#33286a" strokeWidth="9" fill="none" />
        <ellipse rx="56" ry="13" fill="#4a3785" /><ellipse cy="-3" rx="46" ry="8" fill="#6a55b8" stroke="none" />
        <g data-k="glass"><path d="M-12 -36H12L9 -5Q0 0 -9 -5Z" fill="#a03a22" /><path d="M-12 -36H12L11 -27H-11Z" fill="#e8dcff" opacity=".7" stroke="none" /><path d="M-6 -24L-5 -10" stroke="#ffb07a" strokeWidth="3" /></g>
        <path data-k="steam" d="M-3 -44q-7 -8 0 -16t0 -16M6 -46q-6 -7 0 -14" fill="none" stroke="#8a6cc9" strokeWidth="3.5" />
      </g>
    </Layer>
  )
})

export const Smoke = memo(function Smoke({ front = false }: { front?: boolean }) {
  return (
    <Layer k={front ? 'smokeF' : 'smokeB'}>
      {Array.from({ length: front ? FRONT_PUFFS : BACK_PUFFS }, (_, i) => (
        <g key={i} data-k={(front ? 'pf' : 'pb') + i}>
          {front ? <Puff fill={i % 2 ? '#1a1536' : '#211a45'} edge="#3f3380" /> : <Puff fill={i % 2 ? '#2a2156' : '#342a68'} edge={RIM} />}
        </g>
      ))}
      {!front && (
        <g data-k="dust">
          <g data-k="dustRoll"><g transform="scale(.62)"><Puff fill="#cdb98f" edge="#5b4a34" /></g></g>
          <path d="M-46 14H-86M-42 0H-68M-44 26H-70" stroke="#cdb98f" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
    </Layer>
  )
})

export const Boss = memo(function Boss() {
  return (
    <Layer>
      <defs><linearGradient id="sl-hem" x2="0" y2="1"><stop offset=".3" stopColor={NIGHT} stopOpacity="0" /><stop offset=".62" stopColor={NIGHT} stopOpacity=".94" /></linearGradient></defs>
      <g data-k="boss">
        <g data-k="coat">
          <g fill="#0b0d1e" stroke={NIGHT} strokeWidth="6"><Coat /></g>
          <path data-k="edge" d="M-30 -8C-46 10 -112 16 -136 62C-152 100 -166 250 -178 470M30 -8C46 10 112 16 136 62C152 100 166 250 178 470" fill="none" stroke={RIM} strokeWidth="4" />
          <g data-k="detail"><CoatDetail beads="beads" cane="cane" /></g>
          <g data-k="hem"><path d="M-190 60H190V480H-190Z" fill="url(#sl-hem)" /></g>
        </g>
      </g>
    </Layer>
  )
})

/** Eyes on the player's own face, before anyone knows whose face it is. */
export function Eyes({ gap }: { gap: number }) {
  const size = Math.max(0.36, gap / 34)
  return (
    <>
      <defs><radialGradient id="sl-eye"><stop stopColor={LAMP} stopOpacity=".55" /><stop offset="1" stopColor={LAMP} stopOpacity="0" /></radialGradient></defs>
      {[-1, 1].map((side) => (
        <g key={side} transform={`translate(${(side * gap) / 2} 0) scale(${size})`}>
          <circle r="24" fill="url(#sl-eye)" />
          <g data-k={side < 0 ? 'eyeA' : 'eyeB'}>
            <path d={side < 0 ? 'M-13 -4Q0 -14 13 3Q0 12 -13 -4Z' : 'M13 -4Q0 -14 -13 3Q0 12 13 -4Z'} fill={LAMP} />
            <ellipse data-k={side < 0 ? 'pupilA' : 'pupilB'} rx="3" ry="5.4" fill={NIGHT} />
          </g>
        </g>
      ))}
    </>
  )
}

export const Rule = memo(function Rule() {
  return (
    <Layer>
      <g data-k="rule"><path d="M-120 0H-12M12 0H120" stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" /><path d="M0 -6L6 0L0 6L-6 0Z" fill={GOLD} /></g>
    </Layer>
  )
})
