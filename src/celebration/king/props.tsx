/* The palace and everything royal in it, drawn once: the scene, the shop card and the thumbnail share these. */
import { rnd } from '@/entrance/motion'

export const INK = '#1b0a22'
export const PURPLE = '#5b2a9a'
export const PURPLE_DEEP = '#2b0f4e'
export const BURGUNDY = '#7a1230'
export const BURGUNDY_DEEP = '#4a0a1e'
export const GOLD = '#ffc233'
export const SKIN = '#e8b27a'
export const COINS = 22
export const SPARKLES = 26

/** Gold that looks like metal: bands of light and dark, not one yellow. */
export function Foil({ id = 'k-foil' }: { id?: string }) {
  return (
    <defs>
      <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff6c4" />
        <stop offset=".22" stopColor="#ffd650" />
        <stop offset=".45" stopColor="#c98a10" />
        <stop offset=".62" stopColor="#ffe483" />
        <stop offset=".82" stopColor="#d99a1a" />
        <stop offset="1" stopColor="#8f5a05" />
      </linearGradient>
      <linearGradient id={id + '-v'} x2="0" y2="1">
        <stop offset="0" stopColor="#fff3b0" />
        <stop offset=".35" stopColor="#f6bd2c" />
        <stop offset=".7" stopColor="#b9780a" />
        <stop offset="1" stopColor="#ffd96a" />
      </linearGradient>
      <linearGradient id={id + '-sheen'} x1="0" x2="1">
        <stop offset="0" stopColor="#fff" stopOpacity="0" />
        <stop offset=".5" stopColor="#fff" stopOpacity=".85" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
    </defs>
  )
}

/** The crown. The origin is the middle of its lower edge; it is about 130 wide and 90 tall. */
export function Crown() {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <clipPath id="k-crown-clip"><path d="M-62 0L-66 -64L-34 -34L-26 -52L0 -88L26 -52L34 -34L66 -64L62 0Z" /></clipPath>
      <path d="M-56 -4L-52 -44L-30 -28L-22 -46L0 -64L22 -46L30 -28L52 -44L56 -4Z" fill="#7a1230" stroke="#1b0a22" strokeWidth="4" />
      <path d="M-62 0L-66 -64L-34 -34L-26 -52L0 -88L26 -52L34 -34L66 -64L62 0Z" fill="url(#k-foil)" stroke="#1b0a22" strokeWidth="5" />
      <g clipPath="url(#k-crown-clip)">
        <path d="M-58 -2L-56 -62L-38 -40M58 -2L56 -62L38 -40M0 -4V-84" fill="none" stroke="#fff6c4" strokeWidth="3" opacity=".6" />
        <rect data-k="sheen" x="-30" y="-100" width="26" height="120" fill="url(#k-foil-sheen)" transform="rotate(20)" />
      </g>
      <path d="M-62 -2H62L58 -22H-58Z" fill="url(#k-foil-v)" stroke="#1b0a22" strokeWidth="4.5" />
      <path d="M-58 -12H58" stroke="#8f5a05" strokeWidth="2.5" strokeDasharray="1 7" />
      {[-40, -14, 14, 40].map((x, i) => (
        <ellipse key={x} cx={x} cy="-12" rx="6.5" ry="5.5" fill={i % 2 ? '#2f7bff' : '#e3294d'} stroke="#1b0a22" strokeWidth="2.5" />
      ))}
      {[[-66, -64], [-26, -52], [0, -88], [26, -52], [66, -64]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 2 ? 8.5 : 6.5} fill="#fffaf0" stroke="#1b0a22" strokeWidth="3" />
      ))}
      <circle cx="-2.5" cy="-90.5" r="2.4" fill="#fff" stroke="none" />
    </g>
  )
}

/** A seated lion on a plinth, front on. The origin is the middle of the plinth's foot; it is about 190 tall. */
export function Lion() {
  const spikes = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    const r1 = 52 + (i % 2) * 9
    return `${Math.cos(a) * r1},${Math.sin(a) * r1}`
  }).join(' ')
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="4" rx="58" ry="9" fill="#000" opacity=".3" stroke="none" />
      <path d="M-46 0V-50H46V0Z" fill="url(#k-foil-v)" />
      <path d="M-52 -50H52V-60H-52Z" fill="url(#k-foil)" />
      <path d="M-34 -10V-42H34V-10Z" fill="none" stroke="#8f5a05" strokeWidth="3" />
      <path d="M-30 -58Q-38 -110 -18 -128H18Q38 -110 30 -58Z" fill="url(#k-foil)" />
      <path d="M-24 -58V-104M24 -58V-104" stroke="#8f5a05" strokeWidth="3" fill="none" />
      <path d="M-26 -58Q-30 -66 -22 -70L-8 -70L-8 -58ZM26 -58Q30 -66 22 -70L8 -70L8 -58Z" fill="url(#k-foil)" />
      <g transform="translate(0 -150)">
        <path d={`M${spikes.split(' ').join('L')}Z`} fill="url(#k-foil-v)" />
        <circle r="38" fill="url(#k-foil)" />
        <path d="M-30 -8Q-34 -34 -14 -30L-2 -22Q-8 -34 -26 -40" fill="none" stroke="#8f5a05" strokeWidth="3" />
        <path d="M-27 -26L-31 -42L-15 -34Z M27 -26L31 -42L15 -34Z" fill="url(#k-foil)" />
        <ellipse cx="-14" cy="-6" rx="6" ry="5" fill="#fff6d6" /><ellipse cx="14" cy="-6" rx="6" ry="5" fill="#fff6d6" />
        <circle cx="-14" cy="-5" r="2.6" fill={INK} stroke="none" /><circle cx="14" cy="-5" r="2.6" fill={INK} stroke="none" />
        <path d="M-9 4Q0 -1 9 4L5 12H-5Z" fill="#7a1230" />
        <path d="M0 12V18M-12 24Q-2 30 0 18Q2 30 12 24" fill="none" strokeWidth="3.5" />
        <path d="M-10 -14Q-14 -18 -20 -15M10 -14Q14 -18 20 -15" fill="none" strokeWidth="3.5" />
      </g>
    </g>
  )
}

/** The throne, front on. The origin is the floor under its middle; the finial is about 330 up. */
export function Throne() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="5" rx="130" ry="12" fill="#000" opacity=".35" stroke="none" />
      <path d="M-116 0V-14H116V0Z" fill="url(#k-foil)" />
      <path d="M-92 -14V-28H92V-14Z" fill="url(#k-foil-v)" />
      <path d="M-80 -28V-84H80V-28Z" fill="url(#k-foil)" />
      <path d="M-66 -40V-74H66V-40Z" fill="#7a1230" strokeWidth="3.5" />
      <path d="M-52 -57H52" stroke="#ffd96a" strokeWidth="3" strokeDasharray="2 8" />
      <path d="M-76 -84V-304Q-76 -346 0 -352Q76 -346 76 -304V-84Z" fill="url(#k-foil)" />
      <path d="M-58 -84V-298Q-58 -330 0 -334Q58 -330 58 -298V-84Z" fill="#5b1030" />
      <path d="M-58 -150Q0 -132 58 -150M-58 -210Q0 -192 58 -210M-58 -270Q0 -252 58 -270" fill="none" stroke="#8d2347" strokeWidth="4" />
      {[-30, 0, 30].flatMap((x) => [-180, -240, -118].map((y) => <circle key={x + ':' + y} cx={x} cy={y} r="4.4" fill="url(#k-foil)" strokeWidth="2.2" />))}
      <path d="M-94 -64V-124Q-94 -140 -80 -140H-74V-64ZM94 -64V-124Q94 -140 80 -140H74V-64Z" fill="url(#k-foil-v)" />
      <circle cy="-358" r="14" fill="url(#k-foil)" />
      <path d="M-76 -310L-92 -330L-70 -334ZM76 -310L92 -330L70 -334Z" fill="url(#k-foil-v)" />
    </g>
  )
}

/** A gold coin. The origin is its middle. Decoration only: it is never a real Fakka. */
export function Coin() {
  return (
    <g stroke={INK} strokeWidth="2.6">
      <circle r="13" fill="url(#k-foil)" />
      <circle r="8.6" fill="none" stroke="#8f5a05" strokeWidth="2" />
      <text y="5.5" textAnchor="middle" className="k-coin" stroke="none">ق</text>
    </g>
  )
}

/** One door leaf, hinged at the left edge of its own box, 195 wide. */
export function Door() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round">
      <rect x="0" y="-60" width="196" height="960" fill="url(#k-foil-v)" />
      <rect x="14" y="-30" width="168" height="900" fill="#4c0d27" strokeWidth="4" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="26" y={20 + i * 292} width="144" height="260" rx="22" fill="#681033" stroke="url(#k-foil)" strokeWidth="9" />
          <rect x="26" y={20 + i * 292} width="144" height="260" rx="22" fill="none" stroke={INK} strokeWidth="2.5" />
          <path d={`M98 ${50 + i * 292}L142 ${150 + i * 292}L98 ${250 + i * 292}L54 ${150 + i * 292}Z`} fill="none" stroke="url(#k-foil)" strokeWidth="7" />
          <circle cx="98" cy={150 + i * 292} r="16" fill="url(#k-foil)" />
        </g>
      ))}
      {Array.from({ length: 14 }, (_, i) => <circle key={i} cx="10" cy={i * 64 + 12} r="4" fill="#ffe483" strokeWidth="2" />)}
      <g transform="translate(172 436)">
        <circle r="26" fill="url(#k-foil)" />
        <circle r="15" fill="#4c0d27" />
        <path d="M-9 -4L0 -12L9 -4L5 7H-5Z" fill="url(#k-foil-v)" strokeWidth="2.5" />
      </g>
    </g>
  )
}

/** The hall behind the throne. */
export function Hall() {
  const column = (x: number, w: number, tone: number) => (
    <g key={x} opacity={tone}>
      <rect x={x - w / 2} y="64" width={w} height="498" fill="url(#k-column)" stroke={INK} strokeWidth="4" />
      <rect x={x - w / 2 - 8} y="44" width={w + 16} height="26" fill="url(#k-foil)" stroke={INK} strokeWidth="4" />
      <rect x={x - w / 2 - 8} y="552" width={w + 16} height="22" fill="url(#k-foil)" stroke={INK} strokeWidth="4" />
      {[0.3, 0.5, 0.7].map((u) => <path key={u} d={`M${x - w / 2 + w * u} 74V548`} stroke="#ffffff" strokeOpacity=".12" strokeWidth="3" />)}
    </g>
  )
  return (
    <g>
      <defs>
        <linearGradient id="k-wall" x2="0" y2="1"><stop stopColor="#1b0a38" /><stop offset=".6" stopColor="#3a1566" /><stop offset="1" stopColor="#4c1e7e" /></linearGradient>
        <linearGradient id="k-column" x2="1"><stop stopColor="#3b1a68" /><stop offset=".35" stopColor="#7a47c0" /><stop offset=".7" stopColor="#4d2487" /><stop offset="1" stopColor="#25104a" /></linearGradient>
        <linearGradient id="k-floor" x2="0" y2="1"><stop stopColor="#2a1048" /><stop offset="1" stopColor="#0d0420" /></linearGradient>
        <radialGradient id="k-glow" cx=".5" cy=".42" r=".6"><stop stopColor="#ffe9a8" stopOpacity=".85" /><stop offset=".5" stopColor="#ffb64a" stopOpacity=".3" /><stop offset="1" stopColor="#ffb64a" stopOpacity="0" /></radialGradient>
        <linearGradient id="k-carpet" x2="0" y2="1"><stop stopColor="#7a1230" /><stop offset="1" stopColor="#a31a40" /></linearGradient>
      </defs>
      <rect x="-60" y="-60" width="510" height="640" fill="url(#k-wall)" />
      <path d="M95 560V170Q95 96 195 90Q295 96 295 170V560Z" fill="url(#k-glow)" />
      <path d="M95 560V170Q95 96 195 90Q295 96 295 170V560" fill="none" stroke="url(#k-foil)" strokeWidth="10" />
      {column(112, 32, 0.8)}
      {column(278, 32, 0.8)}
      {column(26, 54, 1)}
      {column(364, 54, 1)}
      <rect x="-60" y="26" width="510" height="22" fill="url(#k-foil)" stroke={INK} strokeWidth="4" />
      <path d="M-60 -60H450V26H-60Z" fill="#14072a" />
      <rect x="-60" y="560" width="510" height="300" fill="url(#k-floor)" />
      {Array.from({ length: 9 }, (_, i) => <path key={i} d={`M-60 ${566 + i * i * 4.4 + i * 8}H450`} stroke="#8b5cc8" strokeOpacity=".16" strokeWidth="2" />)}
      {Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${195 + (i - 6) * 20} 560L${195 + (i - 6) * 120} 860`} stroke="#8b5cc8" strokeOpacity=".12" strokeWidth="2" />)}
      <path d="M-30 -20Q40 40 70 120Q120 28 195 24Q270 28 320 120Q350 40 420 -20Z" fill="url(#k-swag)" stroke={INK} strokeWidth="4" />
      <defs><linearGradient id="k-swag" x2="0" y2="1"><stop stopColor="#a31a40" /><stop offset="1" stopColor="#5e0d26" /></linearGradient></defs>
      {Array.from({ length: 12 }, (_, i) => <circle key={i} cx={30 + i * 30} cy={20 + 50 * Math.sin(i / 11 * Math.PI) * 0 + (i % 2) * 6} r="3" fill="#ffe483" opacity=".6" />)}
    </g>
  )
}

export const sparkAt = (i: number) => [rnd(i) * 390, 120 + rnd(i + 40) * 500] as const

/** The player's body in royal dress, from the feet up. The origin is the floor under the middle; the collar is 150 up. */
export function KingBody() {
  const stroke = { stroke: INK, strokeWidth: 4.5, strokeLinejoin: 'round', strokeLinecap: 'round' } as const
  const arm = (side: 'L' | 'R', x: number) => (
    <g transform={`translate(${x} -144)`}>
      <g data-k={'arm' + side} {...stroke}>
        <path d="M-11 -4H11L10 30H-10Z" fill={PURPLE} />
        <path d="M-12 24H12L11 34H-11Z" fill="url(#k-foil-v)" />
        <g transform="translate(0 33)">
          <g data-k={'fore' + side}>
            <path d="M-10 0H10L9 18H-9Z" fill={PURPLE} />
            <path d="M-11 12H11L10 22H-10Z" fill="url(#k-foil-v)" />
            <path d="M-7 22H7L6 34Q0 40 -6 34Z" fill={SKIN} />
            <circle cy="38" r="8" fill={SKIN} />
          </g>
        </g>
      </g>
    </g>
  )
  return (
    <svg viewBox="-110 -330 220 340" className="k-body">
      <g transform="translate(0 -150)"><g data-k="cape" {...stroke}>
        <path d="M-42 -2Q-100 60 -88 150Q0 168 88 150Q100 60 42 -2Z" fill={BURGUNDY} />
        <path d="M-30 0Q-72 64 -62 140Q0 152 62 140Q72 64 30 0Z" fill="#a31a40" stroke="none" />
        <path d="M-88 150Q0 168 88 150" fill="none" stroke="url(#k-foil)" strokeWidth="9" />
        <path d="M-62 126Q0 140 62 126" fill="none" stroke="#ffe483" strokeWidth="2.5" strokeDasharray="1 8" />
      </g></g>
      <g {...stroke}>
        <path d="M-40 -100Q-58 -50 -62 -4H62Q58 -50 40 -100Z" fill={PURPLE} />
        <path d="M-62 -4H62L60 -18H-60Z" fill="url(#k-foil-v)" />
        <path d="M-22 -100L-10 -4M22 -100L10 -4" fill="none" stroke="#8a55d0" strokeWidth="3" />
        <path d="M-16 -2Q-22 8 -8 8H4L2 -2ZM16 -2Q22 8 8 8H-4L-2 -2Z" fill="#ffd650" strokeWidth="3.5" />
        <g data-k="torso">
          <path d="M-38 -154Q0 -166 38 -154L42 -96H-42Z" fill={PURPLE} />
          <path d="M-42 -112H42V-98H-42Z" fill="url(#k-foil-v)" />
          <circle cy="-105" r="8" fill="#e3294d" strokeWidth="3.5" />
          <path d="M-47 -150Q0 -180 47 -150Q44 -128 0 -122Q-44 -128 -47 -150Z" fill="#fbf7ee" />
          {[[-30, -142], [-16, -134], [0, -131], [16, -134], [30, -142], [-8, -146], [8, -146]].map(([x, y], i) => (
            <path key={i} d={`M${x} ${y}l2 7l-2 -2l-2 2Z`} fill={INK} stroke="none" />
          ))}
          <path d="M0 -121V-96" stroke="#ffe483" strokeWidth="3" />
        </g>
      </g>
      {arm('L', -43)}
      {arm('R', 43)}
    </svg>
  )
}
