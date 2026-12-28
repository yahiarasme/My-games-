/* The bike, twice: from the side for the ride, and three-quarters to the camera for the pose. */
export const INK = '#101935'
export const RED = '#e8232f'
export const DARK = '#9f1026'
export const HOT = '#ff6a5c'
export const CHROME = '#d5e0f5'
export const SHADE = '#8b9cc8'
export const TYRE = '#1c2445'
export const CYAN = '#27e0ff'
export const VIOLET = '#a24bff'
export const PINK = '#ff4fb0'
export const AMBER = '#ffb21c'
export const SUN = '#ffe04a'
export const FIRE = '#ff7a1c'
export const CREAM = '#fff1d6'
export const DENIM = '#2f66c9'
export const LEATHER = '#232a4d'
export const SKIN = '#c98650'

export const BOLT = 'M6 -34L-18 4H-3L-10 34L18 -8H3Z'

/** Spokes, rim and brake disc. The whole wheel turns about its origin, 46 units out to the road. */
export function Wheel({ k }: { k: string }) {
  return (
    <g stroke={INK} strokeLinejoin="round">
      <circle r="39" fill="none" strokeWidth="18" /><circle r="39" fill="none" stroke={TYRE} strokeWidth="10" />
      <circle r="30" fill="#33406f" strokeWidth="4" />
      <g data-k={k}>
        <circle r="41.500" fill="none" stroke="#6072ad" strokeWidth="4" strokeDasharray="5 8" />
        {[0, 45, 90, 135].map((a) => <path key={a} d="M0 -30V30" transform={`rotate(${a})`} stroke={CHROME} strokeWidth="3.500" />)}
        <circle r="30" fill="none" stroke={CHROME} strokeWidth="5" />
        <circle r="13" fill={SHADE} strokeWidth="3" /><path d="M0 -10V-6M9 4L6 2M-9 4L-6 2" strokeWidth="3.500" />
        <circle r="5" fill={SUN} strokeWidth="2.500" />
      </g>
    </g>
  )
}
const Spring = ({ d }: { d: string }) => <><path d={d} strokeWidth="15" /><path d={d} stroke={RED} strokeWidth="9" /><path d={d} stroke={CREAM} strokeWidth="9" strokeDasharray="3 4" strokeLinecap="butt" /></>

/** Side view, nose to the right. The rear axle is the origin, the front axle is at (196, 0) and the road at y = 46. */
export function SideBike({ glow, rider = true }: { glow?: string; rider?: boolean }) {
  return (
    <g stroke={INK} strokeWidth="4.500" strokeLinejoin="round" strokeLinecap="round" fill="none">
      {glow && <g data-k="sGlow" stroke="none"><ellipse cx="98" cy="46" rx="190" ry="24" fill={`url(#${glow})`} /></g>}
      {/* Far arm and leg */}
      {rider && <g data-k="sBody0"><path d="M60 -168Q104 -150 146 -136" strokeWidth="24" /><path d="M60 -168Q104 -150 146 -136" stroke="#171d3a" strokeWidth="15" /></g>}
      <g data-k="sRear"><Wheel k="sSpinR" /></g>
      <g data-k="sFront" transform="translate(196 0)"><Wheel k="sSpinF" /></g>
      <g data-k="sFork">
        <path d="M196 0L166 -92" strokeWidth="15" /><path d="M196 0L166 -92" stroke={CHROME} strokeWidth="7" />
        <path d="M150 -26Q158 -62 194 -58Q232 -54 246 -14Q222 -40 194 -40Q168 -40 150 -26Z" fill={RED} /><path d="M166 -44Q194 -58 226 -36" stroke={HOT} strokeWidth="4" />
      </g>
      <path d="M0 0L66 -22" strokeWidth="15" /><path d="M0 0L66 -22" stroke={SHADE} strokeWidth="7" />
      <g data-k="sBody">
        <Spring d="M8 -12L24 -72" />
        <path d="M-52 -58Q-46 -80 -20 -84L60 -84L40 -52Q10 -46 -10 -54Q-30 -72 -52 -58Z" fill={RED} /><path d="M-38 -70Q-26 -76 0 -76" stroke={HOT} strokeWidth="4" />
        <path d="M40 -76H132L150 -20Q140 12 100 14H66Q44 6 44 -20Z" fill="#3a4676" />
        {/* Engine: finned barrel over a polished crankcase */}
        <path d="M84 -68H128L136 -30H78Z" fill={CHROME} /><path d="M82 -60H130M81 -52H132M80 -44H133M79 -36H134" stroke={SHADE} strokeWidth="3.500" />
        <circle cx="102" cy="-6" r="21" fill={CHROME} /><circle cx="102" cy="-6" r="12" fill={SHADE} strokeWidth="3" /><path d="M102 -14V2M94 -6H110" strokeWidth="3" />
        <circle cx="66" cy="-6" r="12" fill={SHADE} />
        <g data-k="sPipe">
          <path d="M128 -46Q152 -30 136 8Q126 22 90 20H34" strokeWidth="17" /><path d="M128 -46Q152 -30 136 8Q126 22 90 20H34" stroke={CHROME} strokeWidth="8" />
          <path d="M44 8L-62 -8Q-76 8 -66 30L44 30Z" fill={CHROME} /><path d="M34 13L-54 0" stroke="#fff" strokeWidth="5" /><path d="M36 25H-60" stroke={SHADE} strokeWidth="5" />
          <path d="M10 5V30M-6 3V30" stroke={AMBER} strokeWidth="6" />
          <ellipse cx="-67" cy="11" rx="7" ry="20" fill="#3a1d28" />
        </g>
        {/* Tank with hand-painted flames */}
        <path d="M54 -86Q70 -122 116 -122Q152 -120 166 -96L154 -74Q104 -66 56 -76Z" fill={RED} />
        <path d="M156 -92Q132 -112 110 -100Q124 -98 126 -90Q104 -98 84 -86Q104 -86 110 -76Q134 -72 154 -76Z" fill={AMBER} strokeWidth="3" /><path d="M156 -88Q138 -98 128 -94Q136 -88 134 -80L154 -78Z" fill={SUN} stroke="none" />
        <path d="M70 -102Q86 -114 112 -114" stroke="#ffb0a4" strokeWidth="6" />
        <circle cx="112" cy="-123" r="6" fill={CHROME} strokeWidth="3" />
        {/* Side panel and its stickers */}
        <path d="M18 -76L74 -72L62 -32L34 -34Z" fill="#fff" /><path d="M46 -70L34 -52H43L39 -38L56 -58H47Z" fill={VIOLET} strokeWidth="2.500" />
        <circle cx="58" cy="-44" r="6.500" fill={CYAN} strokeWidth="2.500" /><circle cx="58" cy="-44" r="2.500" fill={INK} stroke="none" />
        {/* Seat, rail, tail */}
        <path d="M-46 -100Q-40 -112 -18 -106Q10 -98 36 -98Q56 -100 64 -90L58 -78Q0 -74 -36 -84Q-48 -88 -46 -100Z" fill={LEATHER} /><path d="M-34 -100Q0 -90 50 -92" stroke="#5d6cb0" strokeWidth="4" />
        <path d="M-34 -88L-70 -96L-78 -116H-50" strokeWidth="12" /><path d="M-34 -88L-70 -96L-78 -116H-50" stroke={CHROME} strokeWidth="5" />
        <path d="M-66 -92L-50 -86L-52 -72L-68 -78Z" fill="#ff3d4e" /><path data-k="sTail" d="M-66 -92L-50 -86L-52 -72L-68 -78Z" fill="#ffd0c8" stroke="none" />
        {/* Lamps and bars */}
        <path d="M158 -88Q150 -112 164 -124Q184 -128 194 -114L192 -92Q176 -80 158 -88Z" fill={RED} />
        <ellipse cx="196" cy="-104" rx="9" ry="17" fill="#fffbe0" /><path d="M190 -88Q200 -80 196 -72H182Z" fill={AMBER} strokeWidth="3.500" />
      </g>
      {rider && <><g data-k="sLeg">
        <path d="M30 -106Q70 -118 98 -94Q104 -70 86 -30" strokeWidth="37" /><path d="M30 -106Q70 -118 98 -94Q104 -70 86 -30" stroke={DENIM} strokeWidth="28" />
        <path d="M40 -112Q72 -118 92 -98" stroke="#6fa0f5" strokeWidth="5" /><path d="M76 -40L97 -34" stroke="#9cc0ff" strokeWidth="5" />
        <path d="M68 -36H96Q112 -28 116 -15Q116 -8 108 -8H70Q62 -20 68 -36Z" fill="#fff" /><path d="M66 -10H114" stroke={RED} strokeWidth="5" />
      </g>
      <g data-k="sTorso">
        <path d="M-24 8Q-30 -46 0 -84Q24 -98 50 -82Q58 -48 34 6Q6 18 -24 8Z" fill={LEATHER} />
        <path d="M34 -86Q46 -50 28 6Q40 4 40 -8Q60 -50 50 -82Z" fill="#fff" strokeWidth="3.500" />
        <path d="M-22 -8Q6 2 36 -8" stroke={FIRE} strokeWidth="7" /><path d="M-10 -52Q4 -66 14 -74" stroke="#5d6cb0" strokeWidth="5" />
        <path d="M-4 -46L10 -40L4 -30L18 -26L-2 -12L4 -24L-10 -28Z" fill={SUN} strokeWidth="3" />
        <path d="M16 -86Q32 -72 48 -80" stroke={INK} strokeWidth="10" /><path d="M16 -86Q32 -72 48 -80" stroke={SUN} strokeWidth="5" strokeDasharray="4 3" strokeLinecap="butt" />
      </g></>}
      <g data-k="sBars" transform="translate(154 -112)">
        <path d="M-12 24Q-10 -6 -22 -22" strokeWidth="13" /><path d="M-12 24Q-10 -6 -22 -22" stroke={CHROME} strokeWidth="5" />
        <path d="M-16 -18L-2 -56" strokeWidth="8" /><path d="M-16 -18L-2 -56" stroke={CHROME} strokeWidth="3" /><ellipse cx="2" cy="-66" rx="11" ry="14" fill="#9fe6ff" /><path d="M-3 -72L4 -60" stroke="#fff" strokeWidth="3.500" />
        <path d="M-40 -20H-14" strokeWidth="15" /><path d="M-38 -20H-16" stroke="#4d5a94" strokeWidth="8" />
        <g transform="translate(-42 -20)"><g data-k="sFringe"><path d="M0 0L-30 8M0 0L-34 0M0 0L-28 -8" stroke={INK} strokeWidth="8" /><path d="M0 0L-30 8" stroke={PINK} strokeWidth="4" /><path d="M0 0L-34 0" stroke={SUN} strokeWidth="4" /><path d="M0 0L-28 -8" stroke={CYAN} strokeWidth="4" /></g></g>
      </g>
      {rider && <g data-k="sArm">
        <path d="M0 0Q34 22 78 30" strokeWidth="27" /><path d="M0 0Q18 12 38 19" stroke={LEATHER} strokeWidth="19" /><path d="M42 21L78 30" stroke={SKIN} strokeWidth="17" />
        <path d="M36 9L31 28" stroke={FIRE} strokeWidth="5" />
        <path d="M72 20Q88 16 94 26Q96 40 82 42Q70 40 72 20Z" fill={SKIN} /><path d="M83 22V34M90 24V34" strokeWidth="3" />
      </g>}
    </g>
  )
}

/** Three-quarters to the camera, nose to the left. The road under the middle of the bike is the origin. */
export function FrontBikeBack() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="none">
      <g data-k="fGlow" stroke="none"><ellipse cx="20" cy="-2" rx="190" ry="34" fill="url(#bk-glow)" /></g>
      <g transform="translate(88 -52)">
        <ellipse cx="-12" rx="25" ry="47" fill={TYRE} strokeWidth="6" /><ellipse rx="25" ry="47" fill={TYRE} strokeWidth="6" />
        <g transform="scale(.53 1)"><circle r="34" fill="#33406f" /><g data-k="fSpinR">{[0, 45, 90, 135].map((a) => <path key={a} d="M0 -32V32" transform={`rotate(${a})`} stroke={CHROME} strokeWidth="4" />)}</g><circle r="33" stroke={CHROME} strokeWidth="6" /><circle r="11" fill={SUN} /></g>
      </g>
      <g data-k="fBody0">
        <path d="M58 -108Q104 -150 124 -98Q104 -122 66 -92Z" fill={RED} />
        <Spring d="M100 -72L92 -146" />
        <path d="M40 -176Q84 -196 124 -178Q136 -168 126 -154Q84 -150 44 -156Z" fill={LEATHER} /><path d="M58 -174Q90 -184 118 -174" stroke="#5d6cb0" strokeWidth="5" />
        <path d="M112 -166Q146 -174 150 -196" strokeWidth="12" /><path d="M112 -166Q146 -174 150 -196" stroke={CHROME} strokeWidth="5" />
      </g>
      {/* Exhaust, far too big for the engine */}
      <g transform="translate(40 -58)"><g data-k="fPipe">
        <path d="M-10 -14Q8 12 30 6" strokeWidth="20" /><path d="M-10 -14Q8 12 30 6" stroke={CHROME} strokeWidth="10" />
        <path d="M18 -10L104 -28Q120 -4 110 24L22 18Z" fill={CHROME} /><path d="M28 -6L98 -19" stroke="#fff" strokeWidth="6" /><path d="M30 13L104 17" stroke={SHADE} strokeWidth="6" /><path d="M54 -17L58 21M68 -20L72 22" stroke={AMBER} strokeWidth="6" />
        <ellipse cx="110" cy="-2" rx="12" ry="27" fill={SHADE} /><ellipse cx="111" cy="-2" rx="7" ry="18" fill="#3a1d28" strokeWidth="3" />
      </g></g>
    </g>
  )
}
/** Jacket and legs. The seat is the origin. */
export function Rider() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="none">
      {([[-1, 'M-22 4Q-62 -8 -84 22Q-86 58 -76 92'], [1, 'M28 4Q62 -6 78 24Q82 58 72 96']] as const).map(([s, d]) => (
        <g key={s} data-k={'fLeg' + s}>
          <path d={d} strokeWidth="38" /><path d={d} stroke={DENIM} strokeWidth="28" />
          <path d={s < 0 ? 'M-34 0Q-64 -4 -76 22' : 'M42 0Q62 2 71 22'} stroke="#6fa0f5" strokeWidth="5" />
          <g transform={s < 0 ? 'translate(-76 104)' : 'translate(72 108)'}><path d={`M-15 -14H14Q${s * 26} 0 ${s * 27 + 1} 15H${s * -17}Q${s * -20} -2 -15 -14Z`} fill="#fff" /><path d={`M${s * -16} 11H${s * 25}`} stroke={RED} strokeWidth="6" /></g>
        </g>
      ))}
      <g data-k="fTorso">
        <path d="M-44 6Q-58 -56 -42 -84Q-20 -98 0 -98Q24 -98 46 -84Q60 -54 48 6Q0 20 -44 6Z" fill={LEATHER} />
        <path d="M-18 -94L-14 8Q2 13 18 8L22 -94Q2 -100 -18 -94Z" fill="#fff" /><path d="M-18 -94L-32 -66L-16 -50M22 -94L36 -66L18 -50" strokeWidth="4.500" />
        <path d="M-46 -8Q-30 0 -14 1M18 1Q34 0 48 -8" stroke={FIRE} strokeWidth="8" /><path d="M-34 -36l-6 13h6l-4 12" stroke={SUN} strokeWidth="5" />
        <path d="M-16 -92Q2 -52 20 -92" strokeWidth="13" /><path d="M-16 -92Q2 -52 20 -92" stroke={SUN} strokeWidth="7" strokeDasharray="6 4" strokeLinecap="butt" />
        <path d="M2 -68L8 -58L2 -47L-4 -58Z" fill={SUN} strokeWidth="3.500" />
      </g>
    </g>
  )
}
const LAMPS = [[-52, -183], [-6, -187]] as const
export function FrontBike() {
  return (
    <g stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" fill="none">
      <g data-k="fEngine">
        <path d="M-6 -140H64L74 -52Q34 -36 -4 -48Z" fill="#3a4676" />
        <path d="M8 -128H60L64 -88H8Z" fill={CHROME} /><path d="M10 -119H60M10 -109H61M10 -99H62" stroke={SHADE} strokeWidth="4" />
        <circle cx="40" cy="-66" r="21" fill={CHROME} /><circle cx="40" cy="-66" r="12" fill={SHADE} strokeWidth="3.500" /><path d="M40 -74V-58M32 -66H48" strokeWidth="3.500" />
      </g>
      <g data-k="fTank">
        <path d="M-34 -166Q-20 -216 34 -212Q82 -206 80 -170Q76 -140 20 -136Q-24 -140 -34 -166Z" fill={RED} />
        <path d="M78 -172Q58 -190 42 -180Q54 -174 52 -166Q32 -178 16 -166Q36 -164 36 -152Q24 -152 14 -146Q74 -138 78 -172Z" fill={AMBER} strokeWidth="3.500" />
        <path d="M-6 -194Q14 -206 44 -200" stroke="#ffb0a4" strokeWidth="7" />
      </g>
      {/* Everything that lifts and steers */}
      <g data-k="fSteer">
        <g transform="translate(-36 -54)">
          <ellipse cx="13" rx="28" ry="54" fill={TYRE} strokeWidth="6" /><ellipse rx="28" ry="54" fill={TYRE} strokeWidth="6" />
          <g transform="scale(.52 1)"><circle r="40" fill="#33406f" /><g data-k="fSpinF">{[0, 45, 90, 135].map((a) => <path key={a} d="M0 -38V38" transform={`rotate(${a})`} stroke={CHROME} strokeWidth="4.500" />)}</g><circle r="38" stroke={CHROME} strokeWidth="7" /><circle r="12" fill={SUN} /></g>
          <path d="M-24 -20Q-26 0 -21 24M35 -20Q37 0 32 24" stroke="#6072ad" strokeWidth="4" strokeDasharray="6 7" />
        </g>
        <path d="M-62 -52L-54 -158M-10 -52L-4 -160" strokeWidth="17" /><path d="M-62 -52L-54 -158M-10 -52L-4 -160" stroke={CHROME} strokeWidth="8" /><path d="M-64 -54L-59 -116M-12 -54L-8 -116" stroke="#fff" strokeWidth="3" />
        <path d="M-72 -64Q-70 -122 -32 -124Q8 -124 10 -68Q2 -98 -30 -98Q-62 -98 -72 -64Z" fill={RED} /><path d="M-58 -96Q-46 -114 -26 -114" stroke="#ffb0a4" strokeWidth="6" />
        <g transform="translate(-30 -150)"><g data-k="plate">
          <path d="M-24 -4V14M24 -4V14" strokeWidth="7" /><path d="M-24 -4V14M24 -4V14" stroke={CHROME} strokeWidth="3" />
          <rect x="-46" y="12" width="92" height="46" rx="6" fill="#fff" /><path d="M-43 15H43V23H-43Z" fill={CYAN} stroke="none" /><circle cx="-24" cy="19" r="2" fill={INK} stroke="none" /><circle cx="24" cy="19" r="2" fill={INK} stroke="none" />
          <text x="0" y="47" textAnchor="middle" className="bike-plate">قشطة</text>
        </g></g>
        {/* A face, if you have ever been stared at by a motorbike */}
        <path d="M-84 -194Q-82 -226 -28 -230Q28 -228 30 -198Q28 -166 -26 -158Q-80 -164 -84 -194Z" fill={RED} /><path d="M-66 -214Q-46 -222 -24 -222" stroke="#ffb0a4" strokeWidth="6" />
        {LAMPS.map(([x, y], i) => (
          <g key={x} transform={`translate(${x} ${y})`}>
            <circle r="22" fill={CHROME} /><circle r="15.500" fill="#fff6c4" strokeWidth="4" /><path d="M-7 -6Q-4 -10 2 -10" stroke="#fff" strokeWidth="4" />
            <g data-k={'lamp' + i}><circle r="62" fill="url(#bk-lamp)" stroke="none" /><circle r="17" fill="#fff" stroke="none" /></g>
          </g>
        ))}
        <path d="M-82 -210L-36 -194M22 -214L-22 -196" strokeWidth="13" /><path d="M-80 -210L-38 -195M20 -213L-20 -197" stroke={DARK} strokeWidth="6" />
        <circle cx="-88" cy="-172" r="9" fill={AMBER} strokeWidth="4" /><circle cx="34" cy="-178" r="9" fill={AMBER} strokeWidth="4" />
        <path d="M-128 -240Q-96 -226 -70 -224H16Q50 -228 86 -248" strokeWidth="16" /><path d="M-128 -240Q-96 -226 -70 -224H16Q50 -228 86 -248" stroke={CHROME} strokeWidth="7" />
        {[-1, 1].map((s) => (
          <g key={s} transform={s < 0 ? 'translate(-112 -236)' : 'translate(70 -243)'}>
            <path d={s < 0 ? 'M-2 0L4 -44' : 'M8 0Q50 -10 58 -34'} strokeWidth="9" /><path d={s < 0 ? 'M-2 0L4 -44' : 'M8 0Q50 -10 58 -34'} stroke={CHROME} strokeWidth="4" />
            <g transform={s < 0 ? 'translate(4 -58)' : 'translate(60 -50)'}><ellipse rx="16" ry="19" fill="#9fe6ff" /><path d="M-6 -8L6 8" stroke="#fff" strokeWidth="5" /></g>
            <path d={`M${s * 6} ${s < 0 ? -2 : -3}L${s * 34} -12`} strokeWidth="19" /><path d={`M${s * 6} -3L${s * 33} -12`} stroke="#4d5a94" strokeWidth="10" />
            <g transform={`translate(${s * 38} -13)`}><g data-k={'fringe' + s}>{[[24, PINK], [0, SUN], [-24, CYAN]].map(([a, c]) => <g key={a} transform={`rotate(${Number(a) + 90 - s * 22})`}><path d="M0 0Q8 5 34 0" strokeWidth="9" /><path d="M0 0Q8 5 34 0" stroke={c as string} strokeWidth="4.500" /></g>)}</g></g>
          </g>
        ))}
      </g>
      {/* Arms last: they hold on to all of it */}
      <g data-k="fArms">
        {([[-1, 'M-6 -254Q-58 -286 -98 -252', 'M-62 -272Q-84 -270 -100 -250'], [1, 'M76 -254Q124 -272 104 -250Q98 -244 90 -248', 'M112 -262Q116 -250 92 -247']] as const).map(([s, sleeve, bare]) => (
          <g key={s}>
            <path d={sleeve} strokeWidth="32" /><path d={sleeve} stroke={LEATHER} strokeWidth="22" />
            <path d={bare} strokeWidth="24" stroke={INK} /><path d={bare} stroke={SKIN} strokeWidth="15" />
            <g transform={s < 0 ? 'translate(-112 -239)' : 'translate(82 -247)'}><path d="M-15 -8Q-12 -18 0 -17Q14 -17 15 -6Q17 10 6 14Q-8 17 -14 8Z" fill={SKIN} /><path d="M-5 -6V7M4 -7V7" strokeWidth="3.500" /></g>
          </g>
        ))}
      </g>
    </g>
  )
}

/** Wraparounds. 96 units wide, centred between the eyes. */
export function Wraps({ id }: { id: string }) {
  const d = 'M-48 -13Q-24 -23 0 -15Q24 -23 48 -13Q48 6 36 16Q20 22 9 12Q4 3 0 2Q-4 3 -9 12Q-20 22 -36 16Q-48 6 -48 -13Z'
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <defs><clipPath id={id}><path d={d} /></clipPath></defs>
      <path d={d} fill="#0b0f22" stroke={INK} strokeWidth="8" /><path d={d} fill="#0b0f22" stroke="#38427a" strokeWidth="2" />
      <g clipPath={`url(#${id})`}><path d="M-50 -22H50V-7Q0 -12 -50 -7Z" fill="#3b2c8f" /><path d="M-34 -24H-24L-38 20H-48ZM16 -24H30L16 20H4Z" fill={CYAN} opacity=".75" /><g data-k="glint"><path d="M-8 -34H4L-12 34H-24Z" fill="#fff" /></g></g>
    </g>
  )
}

/** One rolling cloud, about 120 units across, with a curl of ink inside. */
export function Smoke({ tone }: { tone: number }) {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M-58 14Q-70 -8 -48 -18Q-46 -44 -20 -42Q-4 -60 18 -46Q42 -50 46 -26Q68 -18 58 4Q64 28 38 32Q24 50 2 38Q-18 50 -34 34Q-58 36 -58 14Z" fill={['#f3f7ff', '#cfdcf7', '#a9bdea'][tone % 3]} stroke={INK} strokeWidth="5" />
      <path d="M-36 8Q-38 -12 -18 -12Q-2 -10 -8 4Q-16 10 -20 2M10 22Q34 26 38 6Q36 -8 22 -4" fill="none" stroke={['#b9c9ee', '#94a9dd', '#7d92cc'][tone % 3]} strokeWidth="5" />
    </g>
  )
}

export function Flame() {
  return (
    <g strokeLinejoin="round">
      <path d="M-24 8Q-40 -26 -14 -52Q-16 -34 -4 -34Q-10 -66 14 -92Q12 -64 28 -48Q36 -58 32 -70Q52 -36 28 8Q0 20 -24 8Z" fill={FIRE} stroke={INK} strokeWidth="5" />
      <path d="M-13 6Q-20 -14 -4 -26Q0 -14 8 -20Q6 -38 14 -48Q14 -30 20 -20Q24 -8 16 6Q0 12 -13 6Z" fill={SUN} />
    </g>
  )
}
