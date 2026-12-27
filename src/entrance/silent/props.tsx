/* Drawings shared by the scene, the shop card and the lobby badge. */
export const NIGHT = '#05070f'
export const GOLD = '#f0b93a'
export const LAMP = '#ffd76a'
export const RIM = '#6a55b8'

/** Lens outline around its own middle. The right one is its mirror. */
const LENS = 'M-21 -12Q-1 -17 19 -11Q22 10 8 16Q-7 21 -17 9Q-23 0 -21 -12Z'

/** Sunglasses, 92 units wide, centred between the eyes. `id` keeps the clip unique on the page. */
export function Shades({ id, glare }: { id: string; glare?: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs><clipPath id={id}><path d={LENS} transform="translate(-24 0)" /><path d={LENS} transform="translate(24 0) scale(-1 1)" /></clipPath></defs>
      <path d="M-44 -9L-54 -13M44 -9L54 -13" stroke={NIGHT} strokeWidth="7" />
      <path d="M-8 -8Q0 -14 8 -8" fill="none" stroke={NIGHT} strokeWidth="8" />
      <g fill="#0c1022" stroke={NIGHT} strokeWidth="6"><path d={LENS} transform="translate(-24 0)" /><path d={LENS} transform="translate(24 0) scale(-1 1)" /></g>
      <g clipPath={`url(#${id})`}>
        <path d="M-50 -20H50V-3Q0 -8 -50 -3Z" fill="#33407a" />
        <path d="M-42 -20L-30 -20L-44 14L-54 14ZM10 -20L19 -20L5 14L0 14Z" fill="#5f70b8" opacity=".7" />
        <g data-k={glare} className="shades-glare"><path d="M-8 -34H6L-10 34H-24ZM12 -34H16L0 34H-4Z" fill="#fff" /></g>
      </g>
      <path d="M-46 -14Q-24 -20 -7 -13M46 -14Q24 -20 7 -13" fill="none" stroke={GOLD} strokeWidth="3" />
      <circle cx="-45" cy="-8" r="2.5" fill={GOLD} /><circle cx="45" cy="-8" r="2.5" fill={GOLD} />
    </g>
  )
}

export const GLINT = 'M0 -22Q2 -3 20 0Q2 3 0 22Q-2 3 -20 0Q-2 -3 0 -22Z'

/** A curl of comic smoke, about 120 units wide. */
export function Puff({ fill, edge }: { fill: string; edge: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-56 22Q-74 4 -54 -10Q-56 -32 -32 -32Q-20 -52 4 -42Q26 -54 38 -32Q62 -32 60 -8Q76 8 56 22Q46 38 24 30Q6 44 -14 31Q-38 40 -56 22Z" fill={fill} stroke={edge} strokeWidth="4" />
      <path d="M-34 4Q-38 -16 -18 -17Q-2 -14 -8 0Q-13 8 -20 1M14 14Q34 18 37 0Q34 -14 21 -8" fill="none" stroke={edge} strokeWidth="4" />
    </g>
  )
}

/** The neighbourhood boss from the neck down: abaya over the shoulders, shawl, beads and a cane. */
export function Coat() {
  return (
    <path d="M-30 -8C-46 10 -112 16 -136 62C-152 100 -166 250 -178 470H178C166 250 152 100 136 62C112 16 46 10 30 -8Q0 8 -30 -8Z" />
  )
}
export function CoatDetail({ beads, cane }: { beads?: string; cane?: string }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-30 -8C-34 40 -26 300 -30 470H30C26 300 34 40 30 -8Q0 8 -30 -8Z" fill="#2c2458" />
      <path d="M-16 -2L0 44L16 -2" fill="none" stroke={GOLD} strokeWidth="3" />
      <path d="M0 60V470" stroke="#1b1640" strokeWidth="4" />
      {[70, 98, 126].map((y) => <circle key={y} cy={y} r="3.6" fill={GOLD} />)}
      <path d="M-30 -8C-34 60 -40 260 -48 470M30 -8C34 60 40 260 48 470" fill="none" stroke={GOLD} strokeWidth="7" />
      <path d="M-41 14C-44 80 -52 260 -62 470M41 14C44 80 52 260 62 470" fill="none" stroke={GOLD} strokeWidth="2.5" strokeDasharray="1 8" />
      {/* Folds, and the lamp catching the shoulders. */}
      <path d="M-104 74Q-112 200 -124 380M-78 60Q-82 160 -90 300M104 74Q112 200 124 380M78 60Q82 160 90 300" fill="none" stroke="#1f1a42" strokeWidth="5" />
      <path d="M-40 6C-60 18 -110 22 -131 62M40 6C60 18 110 22 131 62" fill="none" stroke={LAMP} strokeWidth="5" />
      <path d="M-134 70Q-146 104 -152 160M134 70Q146 104 152 160" fill="none" stroke={RIM} strokeWidth="4" />
      {/* Shawl */}
      <path d="M-36 -10Q0 22 36 -10L48 6Q30 38 -4 34Q-10 90 -22 128L-62 118Q-44 60 -48 6Z" fill="#5a3f92" stroke={NIGHT} strokeWidth="5" />
      <path d="M-40 6Q-34 60 -52 116M-14 34Q-18 84 -32 124" fill="none" stroke="#8a6cc9" strokeWidth="3" />
      <path d="M-60 120L-64 138M-50 123L-53 141M-40 125L-42 143M-30 127L-31 145" stroke="#8a6cc9" strokeWidth="4" />
      {/* One hand rests on the cane, the other counts beads. */}
      <g data-k={cane}>
        <path d="M-92 156V470" stroke={NIGHT} strokeWidth="15" /><path d="M-92 156V470" stroke="#6d4423" strokeWidth="7" />
        <circle cx="-92" cy="142" r="14" fill={GOLD} stroke={NIGHT} strokeWidth="5" /><path d="M-98 137q4 -5 9 -4" stroke="#fff" strokeWidth="3.5" fill="none" />
      </g>
      <path d="M-134 170Q-128 146 -106 148L-78 152Q-70 158 -76 164Q-68 170 -76 176Q-70 183 -80 187Q-78 195 -90 195L-112 196Q-130 192 -134 170Z" fill="#b97a4a" stroke={NIGHT} strokeWidth="5" />
      <path d="M-82 164H-96M-82 176H-97" stroke={NIGHT} strokeWidth="3" />
      <path d="M130 176Q126 152 106 152L82 158Q72 166 80 172L74 180Q74 188 84 188Q88 198 100 198L116 198Q130 194 130 176Z" fill="#b97a4a" stroke={NIGHT} strokeWidth="5" />
      <g transform="translate(84 184)"><g data-k={beads}>
        <path d="M0 0Q-15 34 0 62Q15 34 0 0" fill="none" stroke={GOLD} strokeWidth="2" />
        {[[-5, 9], [-9, 21], [-10, 33], [-8, 45], [-3, 56], [5, 9], [9, 21], [10, 33], [8, 45], [3, 56]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="5" fill={GOLD} stroke={NIGHT} strokeWidth="2.5" />)}
        <path d="M0 60V72M0 72L-4 86M0 72L4 86M0 72V88" stroke={GOLD} strokeWidth="3" />
      </g></g>
    </g>
  )
}
