import { useId } from 'react'
import { DieCut, INK, Svg } from './PremiumStickers'
import './coffee-crew-stickers.css'

/**
 * شِلّة القهوة, second half: the suspicious cat, the confused frog and the arrogant rooster.
 * Same box, outline, shading and layering rules as PremiumStickers; every moving part is its own group.
 * Classes are prefixed cat-, frog-, roo- so they never touch the first three stickers.
 */
export type CrewKind = 'cat' | 'frog' | 'rooster'
export const crewLabels: Record<CrewKind, string> = {
  cat: 'قفشتك',
  frog: 'إنت بتقول إيه؟',
  rooster: 'اتعلم يا ابني',
}

export function SuspiciousCat() {
  const id = useId().replace(/:/g, '')
  const fur = '#f5922e', furLight = '#ffc272', furDark = '#c75d14', cream = '#ffe9c8'
  return (
    <Svg kind="cat">
      <DieCut id={`${id}s`}>
        <path d="M48 66 44 10 98 42 102 42 156 10 152 66c8 6 10 24 0 36-6 8-8 16-8 22 14 6 20 34 20 76H36c0-42 6-70 20-76 0-6-2-14-8-22-10-12-8-30 0-36Z" />
        <path d="M60 190C20 196 14 150 34 136l16 10Z" />
      </DieCut>
      <g className="cat-tail">
        <path fill={fur} d="M62 192C22 198 12 150 32 134c10-4 14 8 8 14-8 12 4 28 28 28Z" />
        <path stroke={furDark} strokeWidth="4" d="M22 160l10 2m-6-18 9 5" />
        <path stroke="none" fill={furDark} d="M32 134c6-4 12 0 10 6-6-4-10-4-10-6Z" />
      </g>
      <g className="cat-body">
        <path fill={fur} d="M100 130c-30 0-52 20-52 70h104c0-50-22-70-52-70Z" />
        <path stroke="none" fill={furDark} d="M138 146c8 12 12 30 12 54h-26c4-20 2-40-6-54Z" />
        <ellipse cx="100" cy="176" rx="22" ry="30" fill={cream} />
        <path stroke={furDark} strokeWidth="3.5" d="M58 156l10 4m-12 10 11 3m70-17-10 4m12 10-11 3" />
        <path stroke="#e8b377" strokeWidth="3" d="M86 168q6 5 12 0m4 0q6 5 12 0m-24 14q6 5 12 0" />
      </g>
      <g className="cat-head">
        <g className="cat-ear-l">
          <path fill={fur} d="M54 66 48 12 66 24 64 30 76 32 98 46Z" />
          <path stroke="none" fill="#f4a1a8" d="M60 56 58 28l8 6-2 4 8 2 8 8Z" />
        </g>
        <g className="cat-ear-r">
          <path fill={fur} d="M146 66 152 12 102 46Z" />
          <path stroke="none" fill="#f4a1a8" d="M140 56 142 28 112 46Z" />
        </g>
        <path fill={fur} d="M100 38C58 38 44 64 48 88c-8 6-8 22 4 28 12 10 30 14 48 14s36-4 48-14c12-6 12-22 4-28 4-24-10-50-52-50Z" />
        <path stroke="none" fill={furDark} d="M146 56c8 10 10 22 6 34 8 8 6 22-4 28-6 4-12 7-20 9 14-8 24-24 22-44-1-10-3-20-4-27Z" />
        <path stroke="none" fill={furLight} d="M64 54q10-10 24-12-16 6-24 24Z" />
        <path stroke={furDark} strokeWidth="5" d="M100 40v16M88 42l2 13M112 42l-2 13" />
        <path stroke={furDark} strokeWidth="4" d="M52 92l12 3m-14 8 13 1M148 92l-12 3m14 8-13 1" />
        <ellipse cx="100" cy="110" rx="28" ry="18" fill={cream} />
        {/* eyes: slit pupils, heavy lids, visible once the sunglasses slide down */}
        {[78, 122].map((x, i) => (
          <g key={x} className={i ? 'cat-eye-r' : 'cat-eye-l'}>
            <ellipse cx={x} cy="78" rx="14" ry="11" fill="#fff6d6" strokeWidth="3.5" />
            <ellipse cx={x + (i ? -3 : 3)} cy="79" rx="8" ry="8.5" fill="#c8e04a" stroke="none" />
            <ellipse cx={x + (i ? -3 : 3)} cy="79" rx="2.4" ry="8.5" fill={INK} stroke="none" />
            <path className={i ? 'cat-lid-r' : 'cat-lid-l'} fill={fur} strokeWidth="3.5"
              d={`M${x - 16} 78q0-14 16-14t16 14q-16 -4-32 0Z`} />
          </g>
        ))}
        <g stroke={INK}>
          <path className="cat-brow-l" strokeWidth="6" stroke={furDark} d="M60 64Q78 56 94 66" />
          <path className="cat-brow-r" strokeWidth="6" stroke={furDark} d="M106 66Q124 52 142 62" />
        </g>
        {/* muzzle: nose, lopsided grin, one canine */}
        <path fill="#ee7f93" strokeWidth="3" d="M92 98h16l-8 9Z" />
        <path strokeWidth="4" d="M100 107q-4 8-16 6M100 107q12 10 30-4" />
        <path fill="#fff" strokeWidth="3" d="M113 111l4 9 5-12Z" />
        <path stroke="#fff" strokeWidth="2.2" d="M64 106l-20-2m21 8-19 5M136 106l20-2m-21 8 19 5" opacity=".9" />
        <path className="cat-sparkle" fill="#fff" strokeWidth="2.5" d="M118 112 121 118 127 121 121 124 118 130 115 124 109 121 115 118Z" />
        <g className="cat-glasses">
          <path fill="#1c1426" strokeWidth="4.5" d="M56 70h40q4 20-12 26-26 2-28-26ZM104 70h40q-2 24-28 26-16-6-12-26Z" />
          <path strokeWidth="5" d="M96 74q4-4 8 0M56 72 46 68M144 72l10-4" />
          <path stroke="none" fill="#fff" fillOpacity=".85" d="M62 74l9 0-8 14-6 0ZM112 74l9 0-8 14-6 0Z" />
        </g>
      </g>
      <g className="cat-point">
        {/* white die-cut edge travels with the paw */}
        <g stroke="#fff" strokeWidth="13" fill="#fff" opacity=".98">
          <path fill="none" d="M196 200Q188 190 176 182" strokeWidth="26" />
          <path d="M158 170 157 124q0-8 7-8t7 8l1 46Z" />
          <ellipse cx="166" cy="176" rx="15" ry="13" />
        </g>
        <path stroke={INK} strokeWidth="22" d="M196 200Q188 190 176 182" />
        <path stroke={fur} strokeWidth="14" d="M196 200Q188 190 176 182" />
        <path fill={cream} strokeWidth="4.5" d="M158 170 157 124q0-8 7-8t7 8l1 46Z" />
        <ellipse cx="166" cy="176" rx="15" ry="13" fill={cream} strokeWidth="4.5" />
        <path stroke={furDark} strokeWidth="3" d="M160 181v6m8-7 1 6m7-8 2 5" />
        <path stroke="none" fill="#fff" d="M160 126q2-4 5-1-2 1-5 1Z" />
      </g>
    </Svg>
  )
}

export function ConfusedFrog() {
  const id = useId().replace(/:/g, '')
  const lime = '#98e03c', limeDark = '#5fae27', limeLight = '#c6f27a'
  return (
    <Svg kind="frog">
      <DieCut id={`${id}s`}>
        <ellipse cx="100" cy="94" rx="64" ry="44" />
        <circle cx="64" cy="56" r="28" /><circle cx="136" cy="56" r="28" />
        <ellipse cx="100" cy="160" rx="58" ry="40" />
        <circle cx="30" cy="124" r="24" /><circle cx="170" cy="124" r="24" />
        <rect x="46" y="176" width="108" height="20" rx="10" />
      </DieCut>
      <g className="frog-body">
        <path fill={lime} d="M100 118c-34 0-60 18-60 44 0 18 18 32 60 32s60-14 60-32c0-26-26-44-60-44Z" />
        <path stroke="none" fill={limeDark} d="M146 128c10 8 14 20 12 34-2 16-18 28-50 32 30-2 40-16 40-34 0-12-2-22-2-32Z" />
        {/* the white sleeveless undershirt */}
        <path fill="#fffdf6" d="M64 118c0-6 2-12 6-16l8 6c0 8 4 12 22 12s22-4 22-12l8-6c4 4 6 10 6 16 8 12 14 28 10 52-10 8-26 12-46 12s-36-4-46-12c-4-24 2-40 10-52Z" />
        <path stroke="none" fill="#dfe4ee" d="M140 124c6 12 8 30 4 50-6 6-16 10-30 12 20-4 28-24 26-62Z" />
        <path stroke="#c9d0de" strokeWidth="3" d="M70 150h60M68 164h64M70 178h58M84 130v8m32-8v8" />
        <path fill="none" strokeWidth="4.5" d="M70 102c-2 8 0 16 8 22M130 102c2 8 0 16-8 22" />
        <path stroke="none" fill="#fff" d="M70 130q-2 14 2 26-6-12-2-26Z" />
      </g>
      <g className="frog-arm-l">
        <path fill={lime} d="M60 132C40 130 28 140 24 154l16 6c2-8 8-14 18-14Z" />
        <g className="frog-hand-l">
          <path fill={lime} d="M24 154c-10-4-14-14-8-24 3-5 9-6 12-2 2-6 10-8 14-2 2 3 2 6 0 10 6-2 12 2 10 10-1 6-8 10-14 10Z" />
          <path stroke={limeDark} strokeWidth="3" d="M22 136l2 8m12-12 0 9m10-3-3 6" />
        </g>
      </g>
      <g className="frog-arm-r">
        <path fill={lime} d="M140 132c20-2 32 8 36 22l-16 6c-2-8-8-14-18-14Z" />
        <g className="frog-hand-r">
          <path fill={lime} d="M176 154c10-4 14-14 8-24-3-5-9-6-12-2-2-6-10-8-14-2-2 3-2 6 0 10-6-2-12 2-10 10 1 6 8 10 14 10Z" />
          <path stroke={limeDark} strokeWidth="3" d="M178 136l-2 8m-12-12 0 9m-10-3 3 6" />
        </g>
      </g>
      <g className="frog-head">
        <path fill={lime} d="M100 56c-36 0-64 14-64 40 0 22 24 38 64 38s64-16 64-38c0-26-28-40-64-40Z" />
        <path stroke="none" fill={limeDark} d="M148 64c10 8 16 18 16 32 0 20-20 34-52 38 28-4 36-22 34-40-1-12-2-22 2-30Z" />
        <ellipse cx="62" cy="106" rx="12" ry="7" fill="#ff9ab0" fillOpacity=".75" stroke="none" />
        <ellipse cx="138" cy="106" rx="12" ry="7" fill="#ff9ab0" fillOpacity=".75" stroke="none" />
        {/* eyes sit up on bumps: the left one pops wider in the animation */}
        {[66, 134].map((x, i) => (
          <g key={x} className={i ? 'frog-eye-r' : 'frog-eye-l'}>
            <circle cx={x} cy="54" r="28" fill={lime} />
            <circle cx={x} cy="54" r="21" fill="#fffdf2" strokeWidth="4" />
            <circle className={i ? 'frog-pupil-r' : 'frog-pupil-l'} cx={x + (i ? -3 : 3)} cy="58" r="9" fill={INK} stroke="none" />
            <circle cx={x + (i ? -6 : 0)} cy="54" r="3.4" fill="#fff" stroke="none" />
            <path stroke="none" fill={limeLight} d={`M${x - 22} 38q10-12 24-14-16 6-24 24Z`} opacity=".9" />
            <circle className={i ? 'frog-lid-r' : 'frog-lid-l'} cx={x} cy="54" r="24" fill={lime} strokeWidth="4" />
          </g>
        ))}
        <path className="frog-brow-r" stroke={limeDark} strokeWidth="6" d="M112 26Q134 14 156 28" />
        <path className="frog-brow-l" stroke={limeDark} strokeWidth="6" d="M44 36Q66 28 88 34" />
        <circle cx="92" cy="92" r="2.4" fill={INK} stroke="none" /><circle cx="108" cy="92" r="2.4" fill={INK} stroke="none" />
        <g className="frog-mouth">
          <path fill="#7d1235" strokeWidth="4.5" d="M60 106Q100 128 140 106 132 130 100 132T60 106Z" />
          <path stroke="none" fill="#ff7b98" d="M82 124q18-8 36 0-18 8-36 0Z" />
        </g>
      </g>
      <g className="frog-q frog-q1">
        <path fill="#ffd23a" strokeWidth="4" d="M158 18c0-10 8-14 16-14s14 6 14 14c0 8-6 10-10 14-2 2-2 4-2 8h-9c-1-8 0-12 6-18 3-3 4-5 4-8 0-3-2-5-5-5s-5 3-5 7Z" />
        <circle cx="177" cy="52" r="5.5" fill="#ffd23a" strokeWidth="3.5" />
      </g>
      <g className="frog-q frog-q2">
        <path fill="#ffd23a" strokeWidth="4" d="M16 30c0-8 6-12 12-12s11 5 11 11c0 7-5 8-8 11-2 2-2 4-2 7h-8c-1-7 0-10 5-14 2-3 3-4 3-6 0-3-2-4-4-4s-4 3-4 6Z" />
        <circle cx="30" cy="62" r="4.8" fill="#ffd23a" strokeWidth="3.2" />
      </g>
    </Svg>
  )
}

export function ArrogantRooster() {
  const id = useId().replace(/:/g, '')
  const red = '#d6402b', redDark = '#a82a1c', gold = '#ffb52e', goldDark = '#e08a12', teal = '#2fb5a5', tealDark = '#1d7f86'
  return (
    <Svg kind="rooster">
      <DieCut id={`${id}s`}>
        <ellipse cx="90" cy="142" rx="56" ry="46" />
        <circle cx="76" cy="66" r="34" />
        <path d="M50 32 60 12 76 26 92 8 100 28 112 22 104 46Z" />
        <path d="M30 62 56 50 56 78Z" />
        <path d="M118 150C150 124 184 96 186 36 150 64 126 96 114 136Z" />
        <rect x="60" y="172" width="60" height="22" rx="8" />
      </DieCut>
      <g className="roo-tail">
        <path fill={tealDark} d="M120 150C152 128 190 106 192 56 156 78 132 108 118 138Z" />
        <path fill={teal} d="M122 150C150 118 180 90 178 36 148 62 130 96 118 134Z" />
        <path fill={goldDark} d="M118 146C134 108 148 80 142 40 126 70 116 98 114 132Z" />
        <path stroke="#9be8d8" strokeWidth="3" d="M170 50q-18 30-42 70M184 76q-22 26-48 58" />
        <path stroke="#ffe08a" strokeWidth="3" d="M136 60q-8 28-16 60" />
      </g>
      <path fill={gold} stroke={INK} d="M70 176v16m-10 4 10-6 10 6m-10-6v6M104 176v16m-10 4 10-6 10 6m-10-6v6" strokeWidth="5" />
      <g className="roo-body">
        <path fill={red} d="M88 98c-36 0-60 22-60 48 0 26 26 42 62 42s58-18 58-46c0-28-24-44-60-44Z" />
        <path stroke="none" fill={redDark} d="M136 112c10 10 14 24 10 40-6 20-26 34-56 34 36 0 54-18 52-44-1-12-2-22-6-30Z" />
        {/* layered breast feathers */}
        <path fill={gold} strokeWidth="3.5" d="M44 140q8 10 16 0 8 10 16 0 8 10 16 0 8 10 16 0M52 158q8 10 16 0 8 10 16 0 8 10 16 0M62 176q8 8 16 0 8 8 16 0" />
        <path stroke="#fff3c4" strokeWidth="3" d="M40 128q6-12 18-18" />
        <g className="roo-wing">
          <path fill={tealDark} d="M92 120C112 112 142 124 150 152 142 178 118 184 98 180 106 168 104 150 92 120Z" />
          <path fill={teal} stroke="none" d="M104 128C120 126 138 138 142 152 130 148 116 144 104 128Z" />
          <path stroke="#9be8d8" strokeWidth="3" d="M110 150q16 8 28 4M104 164q16 8 30 2" />
          <path fill={gold} strokeWidth="3.5" d="M98 178q16 4 34-4-4 10-22 14Z" />
        </g>
      </g>
      <g className="roo-head">
        {/* hackle: the golden neck feathers around the head */}
        <path fill={gold} d="M92 52 116 64 122 84 112 98 108 118 92 108 74 118 62 100 52 84 60 56Z" />
        <path fill={goldDark} stroke="none" d="M110 74 120 86 112 100 108 116 96 108 106 96Z" />
        <path stroke={goldDark} strokeWidth="3" d="M64 92l-6 8m16-2-4 10m18-4 0 10" />
        <path fill="#e8283f" d="M52 40 56 16 68 28 74 8 84 26 96 12 98 36Z" />
        <path stroke="none" fill="#ff7a8a" d="M60 34 62 22 68 30ZM78 28 80 16 86 28Z" />
        <circle cx="76" cy="68" r="32" fill={gold} />
        <path stroke="none" fill={goldDark} d="M98 50c10 10 12 26 6 38-6 12-16 16-26 16 14-6 20-20 18-36-1-8-2-14 2-18Z" />
        <ellipse cx="73" cy="70" rx="14" ry="13" fill="#e8283f" strokeWidth="3.5" />
        <g className="roo-eye">
          <ellipse cx="72" cy="68" rx="10" ry="9" fill="#fff8e6" strokeWidth="3" />
          <circle cx="69" cy="72" r="4.6" fill={INK} stroke="none" />
          <circle cx="67.5" cy="70" r="1.6" fill="#fff" stroke="none" />
          <path className="roo-lid" fill="#c95a30" strokeWidth="3.5" d="M60 69q1-12 12-12t12 12q-12-4-24 0Z" />
        </g>
        <path className="roo-brow" strokeWidth="5.5" stroke={redDark} d="M56 54Q70 44 88 54" />
        <g className="roo-beak">
          <path fill="#ffcc2a" d="M50 66 22 70 48 82 56 76Z" />
          <path fill="#e9a812" stroke="none" d="M46 78 30 72 48 82Z" />
          <path fill="#ffcc2a" strokeWidth="3.5" d="M56 80 36 80 50 90 62 86Z" />
          <path strokeWidth="3.5" d="M50 82q8 4 16-2" />
        </g>
        <path fill="#e8283f" strokeWidth="3.5" d="M60 90c-6 8-2 18 6 18s8-12 2-18Z" />
      </g>
      <g className="roo-chain">
        <path stroke={INK} strokeWidth="11" d="M64 106Q84 134 118 108" />
        <path stroke="#ffcf3a" strokeWidth="6.5" d="M64 106Q84 134 118 108" />
        <path stroke={goldDark} strokeWidth="2" strokeDasharray="1.5 4.5" d="M64 106Q84 134 118 108" />
        <circle cx="91" cy="126" r="9" fill="#ffcf3a" strokeWidth="4" />
        <path stroke="#fff6c8" strokeWidth="2.5" d="M86 123q3-3 6-2" />
        <path className="roo-spark roo-spark1" fill="#fff" strokeWidth="2.2" d="M66 108 68.5 113.5 74 116 68.5 118.5 66 124 63.5 118.5 58 116 63.5 113.5Z" />
        <path className="roo-spark roo-spark2" fill="#fff" strokeWidth="2" d="M66 108 68 112.5 72.5 114.5 68 116.5 66 121 64 116.5 59.5 114.5 64 112.5Z" />
      </g>
    </Svg>
  )
}

export function CrewSticker({ kind }: { kind: CrewKind }) {
  if (kind === 'cat') return <SuspiciousCat />
  return kind === 'frog' ? <ConfusedFrog /> : <ArrogantRooster />
}
