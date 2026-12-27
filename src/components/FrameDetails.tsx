/** Small accents drawn over the moving pieces: steam, water, crumbs and confetti. */
const CONFETTI = [
  [168, 372, -34, -96, '#ff5299'], [172, 368, 6, -120, '#ffce24'], [178, 372, 46, -92, '#19b5b0'],
  [342, 372, 34, -96, '#ffce24'], [338, 368, -6, -120, '#19b5b0'], [332, 372, -46, -92, '#ff5299'],
] as const

export function FrameDetails({ id }: { id: string }) {
  return <svg className="frame-details" viewBox="0 0 512 512" aria-hidden="true">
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
        style={{ '--dx': dx + 'px', '--dy': dy + 'px', animationDelay: x < 256 ? '0s' : '-1.2s' } as React.CSSProperties} />)}
  </svg>
}
