/** Small accents drawn over the moving pieces: steam, the teapot, water, crumbs, fireworks and confetti. */
const CONFETTI = [
  // Thrown off the hoop, out of the circle: start, travel, colour.
  [92, 118, -78, -58, '#ff5299'], [140, 74, -56, -92, '#ffce24'], [70, 170, -86, -14, '#19b5b0'], [196, 48, -26, -82, '#19b5b0'],
  [420, 118, 78, -58, '#ffce24'], [372, 74, 56, -92, '#ff5299'], [442, 170, 86, -14, '#19b5b0'], [316, 48, 26, -82, '#ffce24'],
] as const
const STAR = 'M0-22 6-6 22 0 6 6 0 22-6 6-22 0-6-6Z'
const RAYS = Array.from({ length: 8 }, (_, i) => i * 45)

export function FrameDetails({ id }: { id: string }) {
  return <svg className="frame-details" viewBox="0 0 512 512" aria-hidden="true">
    {id === 'frame-tea' && <>
      <path className="tea-low" d="M352 325H424C420 340 417 350 418 361 422 372 424 386 419 395 412 403 366 403 358 395 351 386 354 372 359 361 361 350 356 340 352 325Z" fill="#f6e3cc" />
      <path className="tea-stream" d="M389 226V396" stroke="#b3261c" strokeWidth="9" strokeLinecap="round" />
      <g className="tea-pot" stroke="#142343" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round">
        <path d="M478 196c26-8 30 34 0 36" fill="none" strokeWidth="14" /><path d="M478 196c26-8 30 34 0 36" fill="none" stroke="#2f7fc1" strokeWidth="5" />
        <path d="M424 214 402 200 388 206 418 240Z" fill="#2f7fc1" />
        <path d="M424 190H476C490 210 488 238 474 248H428C414 238 412 208 424 190Z" fill="#3c97dc" />
        <path d="M426 190C430 172 470 172 474 190Z" fill="#2f7fc1" /><circle cx="450" cy="172" r="6" fill="#ffce24" />
        <path d="M430 204C426 216 427 226 431 234" fill="none" stroke="#d7efff" strokeWidth="5" />
      </g>
    </>}
    {id === 'frame-tea' && [370, 389, 408].map((x, i) =>
      <path key={x} className="tea-steam" d={`M${x} 296 q-14 -14 0 -29 t0 -29`} style={{ animationDelay: i * -.8 + 's' }}
        fill="none" stroke="#fff4d8" strokeWidth="8" strokeLinecap="round" />)}
    {id === 'frame-nile' && <>
      <g fill="none" stroke="#fff9dd" strokeWidth="8" strokeLinecap="round">
        <path className="water-line" d="M93 394Q128 353 170 391 M211 453 Q261 468 318 449 M333 389 Q382 354 412 395" />
      </g>
      {[[178, 376, 0], [192, 388, .5], [330, 380, 1.5], [318, 392, 2]].map(([x, y, delay]) =>
        <circle key={x} className="splash" cx={x} cy={y} r="7" fill="#d9fbff" stroke="#0c6d7c" strokeWidth="3" style={{ animationDelay: -delay! + 's' }} />)}
    </>}
    {id === 'frame-falafel' && <>
      {[166, 256, 346].map((x, i) =>
        <path key={x} className="tea-steam" d={`M${x} ${i === 1 ? 346 : 340} q-12 -12 0 -25 t0 -25`} style={{ animationDelay: i * -.8 + 's' }}
          fill="none" stroke="#fff4d8" strokeWidth="8" strokeLinecap="round" />)}
      {[[148, 372], [236, 382], [276, 380], [362, 372]].map(([x, y], i) =>
        <ellipse key={x} cx={x} cy={y} rx="6" ry="10" className="sesame" fill="#ffea98" stroke="#a55512" strokeWidth="2" style={{ animationDelay: -i * .45 + 's' }} />)}
    </>}
    {id === 'frame-spark' && CONFETTI.map(([x, y, dx, dy, color], i) =>
      <rect key={i} x={x - 6} y={y - 5} width="12" height="10" rx="2" fill={color} stroke="#142343" strokeWidth="2" className="confetti"
        style={{ '--dx': dx + 'px', '--dy': dy + 'px', animationDelay: (i % 4) * .06 + 's' } as React.CSSProperties} />)}
    {id === 'frame-spark' && <>
      {[-1, 1].map(side => <g key={side} transform={side < 0 ? undefined : 'translate(512) scale(-1 1)'} fill="none" strokeLinecap="round">
        <path className="sound" d="M30 338Q8 366 30 394" stroke="#ff5299" strokeWidth="9" />
        <path className="sound" d="M8 322Q-24 366 8 410" stroke="#ffb400" strokeWidth="9" style={{ animationDelay: '.18s' }} />
        {[[34, 44, 34, '#ffb400', 0], [112, -12, 24, '#19b5b0', .22]].map(([x, y, r, color, delay]) =>
          <g key={x} transform={`translate(${x} ${y})`}><g className="firework" stroke={color as string} strokeWidth="8" style={{ animationDelay: delay + 's' }}>
            {RAYS.map(a => <path key={a} d={`M0-${(r as number) * .4}V-${r}`} transform={`rotate(${a})`} />)}
          </g></g>)}
      </g>)}
    </>}
    {id === 'frame-sun' && [[18, 96, 1], [494, 96, 1], [-8, 262, .7], [520, 262, .7], [128, -14, .8], [384, -14, .8]].map(([x, y, size], i) =>
      <g key={i} transform={`translate(${x} ${y}) scale(${size})`}><path className="sun-star" d={STAR} fill="#ffc21f" stroke="#142343" strokeWidth="3" strokeLinejoin="round"
        style={{ animationDelay: (i % 2) * .12 + Math.floor(i / 2) * .1 + 's' }} /></g>)}
  </svg>
}
