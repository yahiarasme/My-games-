import { useId } from 'react'
import type { ReactNode } from 'react'
import './premium-stickers.css'

/**
 * Premium reaction stickers, collection «شِلّة القهوة».
 * Same box as the free stickers (a square svg sized by the host), layered vector art, every moving part is its own
 * group so the CSS can animate parts instead of the whole picture. Arabic labels live outside the illustration.
 */
export type PremiumKind = 'chicken' | 'donkey' | 'croc'
export const premiumLabels: Record<PremiumKind, string> = {
  chicken: 'يا نهار أبيض',
  donkey: 'أستاذ ورئيس قسم',
  croc: 'مش قادر',
}

export const INK = '#2b1633'

/** White die-cut edge: the silhouette painted twice, a thin dark line under a thicker white one. */
export function DieCut({ id, children }: { id: string; children: ReactNode }) {
  return (
    <>
      <defs><g id={id} strokeLinejoin="round">{children}</g></defs>
      <use href={`#${id}`} fill={INK} stroke={INK} strokeWidth="15" opacity=".9" />
      <use href={`#${id}`} fill="#fff" stroke="#fff" strokeWidth="11" />
    </>
  )
}

export function Svg({ kind, children }: { kind: string; children: ReactNode }) {
  return (
    <svg width="23" height="23" viewBox="0 0 200 200" aria-hidden="true" className={`ps ps-${kind}`}
      fill="none" stroke={INK} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  )
}

export function ShockedChicken() {
  const id = useId().replace(/:/g, '')
  const rust = '#e2622b', rustDark = '#b9461f', cream = '#ffe2ae'
  return (
    <Svg kind="chicken">
      <DieCut id={`${id}s`}>
        <ellipse cx="100" cy="80" rx="50" ry="44" />
        <ellipse cx="100" cy="146" rx="50" ry="42" />
        <path d="M72 50C62 34 76 22 86 34 86 14 112 12 114 34 124 24 140 34 128 52Z" />
        <path d="M70 128C48 130 26 114 22 82 20 70 26 62 30 62 30 70 36 74 38 74 34 62 40 54 44 52 44 62 50 68 52 68 52 58 58 52 62 52 62 78 72 100 82 112Z" />
        <path d="M130 128C152 130 174 114 178 82 180 70 174 62 170 62 170 70 164 74 162 74 166 62 160 54 156 52 156 62 150 68 148 68 148 58 142 52 138 52 138 78 128 100 118 112Z" />
        <path d="M58 86 40 70 54 68 38 52 58 56 52 38 70 54ZM142 86 160 70 146 68 162 52 142 56 148 38 130 54Z" />
        <rect x="70" y="172" width="60" height="22" rx="8" />
      </DieCut>
      {/* legs */}
      <g fill="#ffbd1f">
        <path d="M82 172v14m-12 6 12-8 12 8m-12-8v8" strokeWidth="5" />
        <path d="M118 172v14m-12 6 12-8 12 8m-12-8v8" strokeWidth="5" />
      </g>
      <g className="ps-chicken-body">
        {/* neck ruff, the feathers that jump out */}
        <g className="ps-ruff-l" fill={rust}>
          <path d="M58 86 40 70 54 68 38 52 58 56 52 38 70 54Z" />
        </g>
        <g className="ps-ruff-r" fill={rust}>
          <path d="M142 86 160 70 146 68 162 52 142 56 148 38 130 54Z" />
        </g>
        <g className="ps-wing-l">
          <path fill={rustDark} d="M70 128C48 130 26 114 22 82 20 70 26 62 30 62 30 70 36 74 38 74 34 62 40 54 44 52 44 62 50 68 52 68 52 58 58 52 62 52 62 78 72 100 82 112Z" />
          <path stroke="#ffd7a1" strokeWidth="3" d="M32 78q6 18 20 30M44 66q4 18 16 32" />
        </g>
        <g className="ps-wing-r">
          <path fill={rustDark} d="M130 128C152 130 174 114 178 82 180 70 174 62 170 62 170 70 164 74 162 74 166 62 160 54 156 52 156 62 150 68 148 68 148 58 142 52 138 52 138 78 128 100 118 112Z" />
          <path stroke="#ffd7a1" strokeWidth="3" d="M168 78q-6 18-20 30M156 66q-4 18-16 32" />
        </g>
        <path fill={rust} d="M100 104c-30 0-52 18-52 44s22 40 52 40 52-14 52-40-22-44-52-44Z" />
        <path fill={rustDark} stroke="none" d="M138 122c10 10 14 22 8 34-8 18-30 28-52 28 28 4 54-8 60-30 4-14-2-26-16-32Z" />
        <path fill={cream} d="M100 120c-20 0-34 12-34 30s14 30 34 30 34-12 34-30-14-30-34-30Z" />
        <path stroke="#e0a65d" strokeWidth="3" d="M80 140q6 6 12 0m4 0q6 6 12 0m-30 16q6 6 12 0m4 0q6 6 12 0" />
        <path stroke="#fff3da" strokeWidth="4" d="M60 138q3-10 12-16" />
      </g>
      <g className="ps-chicken-head">
        <g className="ps-tuft" fill="#f08a45">
          <path d="M92 40 84 22 98 32 102 14 108 32 120 22 112 42Z" />
        </g>
        <path fill="#e8283f" d="M72 52C58 36 74 18 86 32 84 8 114 6 114 32 128 18 146 34 128 54Z" />
        <path stroke="none" fill="#ff7a8a" d="M80 40c-4-6 2-10 5-4m10-9c4-6 10-4 10 2" />
        <path fill={rust} d="M100 36c-30 0-54 18-54 44 0 22 22 40 54 40s54-18 54-40c0-26-24-44-54-44Z" />
        <path fill={rustDark} stroke="none" d="M138 54c10 8 14 18 14 28 0 20-18 36-44 38 28-2 40-22 38-40-2-12-6-20-8-26Z" />
        <path stroke="#ffb27a" strokeWidth="4" d="M60 62q8-12 22-16" />
        {/* wattle, behind the beak */}
        <path fill="#e8283f" d="M94 120c-8 12-4 24 6 24s14-12 6-24Z" />
        {/* eyes */}
        {[78, 122].map((x, i) => (
          <g key={x} className="ps-eye" style={{ transformOrigin: `${x}px 78px` }}>
            <circle cx={x} cy="78" r="19" fill="#fffdf4" strokeWidth="4.5" />
            <path stroke="#f08f8f" strokeWidth="1.8" d={i ? 'M136 70l-8 4m10 6-9 0' : 'M64 70l8 4m-10 6 9 0'} />
            <g className="ps-pupil" style={{ transformOrigin: `${x}px 78px` }}>
              <circle cx={x + (i ? -2 : 2)} cy="79" r="7" fill={INK} stroke="none" />
              <circle cx={x + (i ? -4 : 0)} cy="76" r="2.6" fill="#fff" stroke="none" />
            </g>
          </g>
        ))}
        <g className="ps-brows" strokeWidth="6">
          <path d="M58 54Q72 40 92 50" /><path d="M108 50Q128 40 142 54" />
        </g>
        {/* beak */}
        <g className="ps-jaw">
          <path fill="#7f1230" d="M84 104h32c0 20-8 30-16 30s-16-10-16-30Z" />
          <path fill="#ff6f8c" stroke="none" d="M92 122q8-8 16 0 0 8-8 8t-8-8Z" />
          <path fill="#ffc21f" d="M86 128Q100 144 114 128 108 122 100 122T86 128Z" />
        </g>
        <path fill="#ffc21f" d="M80 98Q100 82 120 98 112 110 100 110T80 98Z" />
        <path stroke="none" fill="#fff2a8" d="M88 96q8-6 16-5-6 6-16 5Z" />
      </g>
      <g className="ps-lines" strokeWidth="5">
        <path d="M30 40 14 30M24 58 6 56M36 22 28 6" />
        <path d="M170 40 186 30M176 58 194 56M164 22 172 6" />
      </g>
      <path className="ps-sweat" fill="#58cffb" strokeWidth="3.5" d="M176 100c0 7 8 10 8 17a8 8 0 1 1-16 0c0-7 8-10 8-17Z" />
      <path className="ps-feather" fill="#ffb27a" strokeWidth="3" d="M150 30q16-6 22 8-12 10-26 4Z" />
    </Svg>
  )
}

export function IntellectualDonkey() {
  const id = useId().replace(/:/g, '')
  const grey = '#9fb0c4', greyDark = '#7889a0', muzzle = '#f2e4cc', tweed = '#8c5a3c', tweedDark = '#6c4029'
  return (
    <Svg kind="donkey">
      <DieCut id={`${id}s`}>
        <ellipse cx="100" cy="86" rx="52" ry="54" />
        <ellipse cx="100" cy="118" rx="38" ry="28" />
        <path d="M60 70C36 44 40 6 64 8c20 2 26 30 24 56ZM140 70c24-26 20-64-4-62-20 2-26 30-24 56Z" />
        <path d="M30 200c0-40 30-62 70-62s70 22 70 62Z" />
      </DieCut>
      {/* body: tweed jacket, shirt, tie */}
      <path fill={tweed} d="M30 200c0-36 28-58 70-58s70 22 70 58Z" />
      <path stroke="none" fill={tweedDark} d="M30 200c0-20 8-36 20-46-2 18 0 34 4 46Z" />
      <path fill="#fff8ea" d="M80 146l20 28 20-28q-10-6-20-6t-20 6Z" />
      <path fill="#e6283f" d="M94 156h12l4 28-10 10-10-10Z" />
      <path fill="#b61c30" stroke="none" d="M100 156h6l4 28-6 6Z" />
      <path fill={tweedDark} d="M80 146 62 178 84 190 100 174ZM120 146l18 32-22 12-16-16Z" />
      <path stroke="#b98760" strokeWidth="2.5" d="M44 176l8 6m6 4 8 6M150 176l-8 6m-6 4-8 6" />
      <g className="ps-arm-l">
        <path fill={tweed} d="M44 150c-8 12-6 28 10 36l26-6-4-22Z" />
        <rect x="64" y="172" width="26" height="14" rx="5" fill="#fff8ea" transform="rotate(-18 77 179)" />
        <path fill="#56627a" d="M72 178c0-8 6-12 12-10 8 2 12 8 10 16-2 6-8 8-14 6-6-2-8-6-8-12Z" />
        <path stroke="none" fill="#7a88a3" d="M78 174q6-4 12 0-4 6-12 0Z" />
      </g>
      <g className="ps-arm-r">
        <path fill={tweed} d="M156 150c8 12 6 28-10 36l-26-6 4-22Z" />
        <rect x="110" y="172" width="26" height="14" rx="5" fill="#fff8ea" transform="rotate(18 123 179)" />
        <path fill="#56627a" d="M106 178c0-8-6-12-12-10-8 2-12 8-10 16 2 6 8 8 14 6 6-2 8-6 8-12Z" />
        <path stroke="none" fill="#7a88a3" d="M122 174q-6-4-12 0 4 6 12 0Z" />
      </g>
      {/* ears */}
      <g className="ps-ear-l">
        <path fill={grey} d="M62 72C36 46 40 6 64 8c20 2 28 30 26 56Z" />
        <path fill="#f4a9b8" stroke="none" d="M60 60C46 42 48 20 62 18c12 2 16 20 16 38Z" />
        <path stroke="none" fill="#c2d0e0" d="M50 24q2-10 10-14" />
      </g>
      <g className="ps-ear-r">
        <path fill={grey} d="M138 72c26-26 22-66-2-64-20 2-28 30-26 56Z" />
        <path fill="#f4a9b8" stroke="none" d="M140 60c14-18 12-40-2-42-12 2-16 20-16 38Z" />
        <path stroke="none" fill="#c2d0e0" d="M150 24q-2-10-10-14" />
      </g>
      <g className="ps-donkey-head">
        <path fill="#3e4663" d="M84 28 90 10 98 26 108 8 112 28 124 14 120 38Z" />
        <path fill={grey} d="M100 32c-32 0-52 22-52 52 0 20 12 34 24 42h56c12-8 24-22 24-42 0-30-20-52-52-52Z" />
        <path stroke="none" fill={greyDark} d="M138 46c10 10 14 22 12 38-2 18-12 32-26 42h-22c24-6 36-30 36-52 0-10-2-20 0-28Z" />
        <path stroke="none" fill="#c2d0e0" d="M60 56q8-12 22-16-12 8-16 24Z" />
        <ellipse cx="100" cy="122" rx="38" ry="28" fill={muzzle} />
        <path stroke="none" fill="#fffaf0" d="M72 116q6-10 16-12-10 8-12 20Z" />
        <ellipse cx="88" cy="114" rx="4" ry="5.5" fill="#6a4f55" stroke="none" />
        <ellipse cx="112" cy="114" rx="4" ry="5.5" fill="#6a4f55" stroke="none" />
        <path d="M82 134Q100 144 120 130M120 130l7-6" strokeWidth="4" />
        <path d="M80 130q-2-4 0-8" strokeWidth="2.5" stroke="#b7a68b" />
        {/* eyes behind the glasses */}
        {[78, 122].map((x, i) => (
          <g key={x}>
            <ellipse cx={x} cy="84" rx="13" ry="11" fill="#fffdf4" strokeWidth="3" />
            <circle cx={x + 5} cy="86" r="5.5" fill={INK} stroke="none" />
            <circle cx={x + 3} cy="84" r="1.8" fill="#fff" stroke="none" />
            <path className={i ? 'ps-lid-r' : 'ps-lid-l'} fill={grey} strokeWidth="3.5"
              d={`M${x - 15} 85q0-16 15-16t15 16q-15 -7-30 0Z`} />
          </g>
        ))}
        <g className="ps-glasses">
          <clipPath id={`${id}c`}><circle cx="78" cy="84" r="17" /><circle cx="122" cy="84" r="17" /></clipPath>
          <circle cx="78" cy="84" r="17" fill="#cfeaff" fillOpacity=".28" stroke="#1d2e52" strokeWidth="5" />
          <circle cx="122" cy="84" r="17" fill="#cfeaff" fillOpacity=".28" stroke="#1d2e52" strokeWidth="5" />
          <path stroke="#1d2e52" strokeWidth="5" d="M94 82q6-5 12 0M61 80 50 76M139 80l11-4" />
          <g clipPath={`url(#${id}c)`}>
            <path className="ps-glint" stroke="none" fill="#fff" fillOpacity=".95" d="M50 62l9 0-22 44h-9ZM64 62l4 0-22 44h-4Z" />
          </g>
        </g>
        <g className="ps-brows" stroke="#3e4663" strokeWidth="7">
          <path className="ps-brow-l" d="M58 62Q76 56 94 66" />
          <path className="ps-brow-r" d="M106 66Q124 54 142 62" />
        </g>
      </g>
      <g className="ps-reach">
        <path stroke={INK} strokeWidth="26" d="M172 206Q164 142 118 100" />
        <path stroke={tweed} strokeWidth="17" d="M172 206Q164 142 118 100" />
        <path stroke="#fff8ea" strokeWidth="17" strokeLinecap="butt" d="M152 150l-4 -8" opacity="0" />
        <ellipse cx="112" cy="94" rx="12" ry="11" fill="#56627a" />
        <path stroke="none" fill="#7a88a3" d="M105 89q6-5 13-1-4 6-13 1Z" />
      </g>
    </Svg>
  )
}

export function LaughingCrocodile() {
  const id = useId().replace(/:/g, '')
  const green = '#5ec63e', greenDark = '#3b9a2c', belly = '#eef59a'
  return (
    <Svg kind="croc">
      <DieCut id={`${id}s`}>
        <ellipse cx="100" cy="82" rx="56" ry="48" />
        <circle cx="66" cy="40" r="19" /><circle cx="134" cy="40" r="19" />
        <ellipse cx="100" cy="164" rx="54" ry="38" />
        <path d="M64 166C40 160 18 168 12 190l40 4Z" />
      </DieCut>
      <g className="ps-tail">
        <path fill={green} d="M66 166C42 158 18 164 10 188 28 184 40 190 56 192 66 188 76 180 78 172Z" />
        <path stroke="none" fill={greenDark} d="M10 188c16-5 32-3 46 4-18 2-32-2-46-4Z" />
        <path strokeWidth="3" d="M30 172l-2 8m12-12-2 8" stroke={greenDark} />
      </g>
      <g className="ps-croc-body">
        <path fill={green} d="M100 124c-34 0-54 20-54 46 0 18 22 28 54 28s54-10 54-28c0-26-20-46-54-46Z" />
        <path stroke="none" fill={greenDark} d="M142 134c8 8 12 20 10 32-2 20-24 30-52 30 32-2 46-16 48-34 1-12-2-20-6-28Z" />
        <path fill={belly} d="M100 138c-22 0-34 12-34 28s14 28 34 28 34-12 34-28-12-28-34-28Z" />
        <path stroke="#b9c46a" strokeWidth="3" d="M80 156q20 8 40 0M78 172q22 8 44 0" />
        <g className="ps-hand-l" fill={green}>
          <path d="M58 150c-6 10-2 22 12 26l14-12c-4-10-12-16-26-14Z" />
          <path strokeWidth="3" d="M72 176l-2 6m9-7-1 6" />
        </g>
        <g className="ps-hand-r" fill={green}>
          <path d="M142 150c6 10 2 22-12 26l-14-12c4-10 12-16 26-14Z" />
          <path strokeWidth="3" d="M128 176l2 6m-9-7 1 6" />
        </g>
      </g>
      <g className="ps-croc-head">
        <g transform="translate(100 30) scale(.88) translate(-100 -30)">
        {/* mouth interior */}
        <path fill="#7d1235" d="M38 98Q100 110 162 98L156 130Q100 152 44 130Z" />
        <path stroke="none" fill="#ff7b98" d="M70 132Q100 106 130 132 100 142 70 132Z" />
        <path stroke="#d8456a" strokeWidth="3" d="M100 118v14" />
        <g className="ps-jaw">
          <path fill={green} d="M44 124Q100 148 156 124 160 168 100 172T44 124Z" />
          <path stroke="none" fill={greenDark} d="M136 146q14-8 20-22 4 40-52 48 20-8 32-26Z" />
          <path stroke="none" fill="#a6ee7c" d="M60 144q8 8 20 10-14 0-20-10Z" />
          <path fill="#fff" strokeWidth="3" d="M56 126l6-12 6 14ZM82 132l6-12 6 14ZM108 133l6-14 6 14ZM134 128l6-12 6 12Z" />
        </g>
        <path fill={green} d="M32 88C32 54 62 38 100 38s68 16 68 50q0 14-14 14Q100 94 46 102 32 102 32 88Z" />
        <path stroke="none" fill={greenDark} d="M150 50c10 8 18 20 18 38q0 14-14 14-10-2-20-4 20-6 22-24 0-16-6-24Z" />
        <path fill="#fff" strokeWidth="3" d="M48 100l8 14 8-12ZM70 103l8 16 8-14ZM94 104l7 16 7-16ZM114 103l8 14 8-14ZM136 100l8 14 6-16Z" />
        {[66, 134].map((x, i) => (
          <g key={x}>
            <circle cx={x} cy="44" r="19" fill={green} />
            <path stroke="none" fill="#a6ee7c" d={i ? 'M124 34q6-6 14-5' : 'M56 34q6-6 14-5'} />
            <path strokeWidth="5" d={`M${x - 11} 48q11-18 22 0`} />
            <path strokeWidth="3" d={i ? 'M152 52l8-2m-6 8 8 2' : 'M48 52l-8-2m6 8-8 2'} />
          </g>
        ))}
        <circle cx="90" cy="68" r="3" fill={INK} stroke="none" /><circle cx="110" cy="68" r="3" fill={INK} stroke="none" />
        <ellipse cx="50" cy="86" rx="10" ry="6" fill="#ff8aa6" fillOpacity=".7" stroke="none" />
        <ellipse cx="150" cy="86" rx="10" ry="6" fill="#ff8aa6" fillOpacity=".7" stroke="none" />
        </g>
      </g>
      <g className="ps-tears">
        {[0, 1, 2].map(n => (
          <path key={`l${n}`} className={`ps-tear ps-tear-l${n}`} fill="#5ad2ff" strokeWidth="3"
            d="M34 62c0 6 7 8 7 14a7 7 0 1 1-14 0c0-6 7-8 7-14Z" />
        ))}
        {[0, 1, 2].map(n => (
          <path key={`r${n}`} className={`ps-tear ps-tear-r${n}`} fill="#5ad2ff" strokeWidth="3"
            d="M166 62c0 6 7 8 7 14a7 7 0 1 1-14 0c0-6 7-8 7-14Z" />
        ))}
      </g>
    </Svg>
  )
}

export function PremiumSticker({ kind }: { kind: PremiumKind }) {
  if (kind === 'chicken') return <ShockedChicken />
  return kind === 'donkey' ? <IntellectualDonkey /> : <LaughingCrocodile />
}
