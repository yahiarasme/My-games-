/* The café corner, drawn once: the podium and the shop card share these. */
export const INK = '#2b1710'
export const PLASTIC = '#fbf8ef'
export const PLASTIC_SHADE = '#d6d0bf'
export const WOOD = '#b0692f'
export const TEA = '#c8650f'
export const PAPER = '#efe6cf'
export const SKIN = '#e8b27a'

/** A white monobloc chair, front on. The origin is the floor between its feet; the seat is 94 units up. */
export function Chair() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="3" rx="62" ry="9" fill="#000" opacity=".18" stroke="none" />
      <path d="M-30 -92L-37 0M30 -92L37 0" fill="none" strokeWidth="9" stroke={INK} />
      <path d="M-30 -92L-37 0M30 -92L37 0" fill="none" strokeWidth="4" stroke={PLASTIC_SHADE} />
      <path d="M-22 -96L-26 -12M22 -96L26 -12" fill="none" strokeWidth="7" stroke={INK} opacity=".55" />
      <g data-k="chairBody"><g transform="translate(0 94)">
        <path d="M-37 -250Q-40 -272 0 -272Q40 -272 37 -250L33 -128Q0 -118 -33 -128Z" fill={PLASTIC} />
        <path d="M-26 -246Q0 -254 26 -246M-26 -218Q0 -226 26 -218M-26 -190Q0 -198 26 -190M-26 -162Q0 -170 26 -162" fill="none" stroke={PLASTIC_SHADE} strokeWidth="6" />
        <path d="M-37 -250Q-40 -272 0 -272Q40 -272 37 -250" fill="none" stroke="#fff" strokeWidth="3" opacity=".9" />
        <path d="M-44 -100Q-46 -112 -34 -114L34 -114Q46 -112 44 -100L40 -84Q0 -78 -40 -84Z" fill={PLASTIC} />
        <path d="M-40 -84Q0 -78 40 -84L38 -90Q0 -84 -38 -90Z" fill={PLASTIC_SHADE} stroke="none" />
      </g></g>
    </g>
  )
}

/** A small round wooden café table. The origin is the floor under its middle; the top is 150 units up. */
export function Table() {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cx="0" cy="4" rx="60" ry="9" fill="#000" opacity=".18" stroke="none" />
      <path d="M-30 -140L-44 0M30 -140L44 0M0 -138L0 -10" fill="none" strokeWidth="12" stroke={INK} />
      <path d="M-30 -140L-44 0M30 -140L44 0M0 -138L0 -10" fill="none" strokeWidth="6" stroke={WOOD} />
      <path d="M-40 -66H40" strokeWidth="7" />
      <ellipse cx="0" cy="-146" rx="62" ry="16" fill="#8a4a1d" />
      <ellipse cx="0" cy="-152" rx="62" ry="16" fill={WOOD} />
      <path d="M-44 -156Q-10 -166 30 -160M-30 -148Q0 -144 38 -150" fill="none" stroke="#d58a47" strokeWidth="3" opacity=".8" />
    </g>
  )
}

/** A tea glass with its spoon, the origin on the table under its foot. Sixty units of tea at most. */
export function Glass({ k }: { k: string }) {
  return (
    <g stroke={INK} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <ellipse cy="2" rx="26" ry="6" fill="#fff" />
      <ellipse cy="1" rx="26" ry="6" fill="none" stroke="#d63a2f" strokeWidth="2.5" />
      <clipPath id={'np-glass-' + k}><path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" /></clipPath>
      <path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" fill="#ffecc4" fillOpacity=".55" />
      <g clipPath={`url(#np-glass-${k})`}>
        <g data-k={k + 'Tea'}><g transform="translate(0 44)">
          <rect x="-24" y="-44" width="48" height="60" fill={TEA} stroke="none" />
          <ellipse cy="-44" rx="17" ry="3.2" fill="#f0902d" stroke="none" />
        </g></g>
        <path d="M-10 -6L-12 -44" stroke="#fff" strokeWidth="3" opacity=".6" />
      </g>
      <path d="M-13 -2L-16 -52Q0 -47 16 -52L13 -2Q0 3 -13 -2Z" fill="none" />
      <path d="M-17 -52Q0 -47 17 -52" fill="none" stroke="#fff" strokeWidth="3" />
      <path d="M2 -14L13 -64" strokeWidth="2.5" stroke={INK} />
      <ellipse cx="14" cy="-67" rx="4" ry="6" fill="#d8dce6" transform="rotate(14 14 -67)" />
    </g>
  )
}

/** The newspaper: the front page as the reader holds it up. The origin is the middle of its top edge. */
export function Front() {
  return (
    <g stroke={INK} strokeLinejoin="round" strokeLinecap="round">
      <text x="0" y="22" textAnchor="middle" className="cel-plain" style={{ fontSize: 15 }} fill={INK}>جورنال الحتّة</text>
      <path d="M-46 28H46" strokeWidth="2.5" />
      <rect x="-46" y="34" width="92" height="26" fill="#d94a3a" stroke={INK} strokeWidth="2.5" />
      <text x="0" y="55" textAnchor="middle" className="cel-plain" style={{ fontSize: 19 }} fill="#fff6df">فوز متوقع</text>
      <path d="M-46 68H4M-46 76H4M-46 84H-10M10 66H46V90H10Z" strokeWidth="2.5" fill="none" />
      <path d="M12 82L22 74L30 82L38 72L44 80" strokeWidth="2" fill="none" />
    </g>
  )
}

/** Hands and sleeves are the same for every reader. The arm hangs down its own +y axis. */
export function Arm({ side, reachKey }: { side: -1 | 1; reachKey: string }) {
  return (
    <g stroke={INK} strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M-9 -3Q0 -9 9 -3L8 40Q0 45 -8 40Z" fill="#3aa0c8" />
      <path d="M-8 30H8" stroke="#2478a0" strokeWidth="3" />
      <g transform="translate(0 40)">
        <g data-k={reachKey}>
          <path d="M-7 -2Q0 -6 7 -2L6 40H-6Z" fill={SKIN} />
          <g transform="translate(0 44)">
            <path d="M-8 -2Q-11 10 -3 13Q6 15 9 5L7 -3Z" fill={SKIN} />
            <path d={side > 0 ? 'M-6 6L-9 14' : 'M6 6L9 14'} strokeWidth="2.5" fill="none" />
          </g>
        </g>
      </g>
    </g>
  )
}
