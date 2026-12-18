/** The reaction keeps its original wire key so existing votes use the new artwork too. */
export function OnionSticker() {
  return (
    <svg width="23" height="23" aria-hidden="true" viewBox="0 0 120 120" className="onion" fill="#142343"
      stroke="#142343" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
      <g className="onion-head">
        <path d="M53 108l-6 6m13-6v8m7-8 6 6" fill="none" />
        <path fill="#b663cc" d="M60 17C55 38 11 35 11 73c0 26 24 37 49 37s49-11 49-37c0-36-41-36-49-56Z" />
        <path fill="#edabf0" stroke="none" d="M60 23C51 42 17 40 17 70c0 23 24 33 43 33 21 0 40-11 40-30 0-27-31-33-40-50Z" />
        <path fill="#ffd4ec" stroke="none" d="M59 30Q-3 86 60 104q61-16-1-74Z" />
        <path fill="none" stroke="#fff4dc" strokeWidth="3" d="M22 59q3-6 10-9m-14 19 1-3" />
        <g transform="rotate(-12 60 27)">
          <path fill="#dc2341" d="M35 35 41 9Q58 3 77 9l8 26q-25-6-50 0Z" />
          <path fill="#ff6147" stroke="none" d="m39 32 4-21q11-4 25-2l2 19q-16-1-31 4Z" />
          <path fill="none" strokeWidth="3" d="M60 12Q87 2 93 20" />
          <g className="onion-tassel">
            <path d="M93 20q-5 7-4 16l10-2q-1-8-6-14Z" />
            <path d="m90 24 6-1" stroke="#ffca35" strokeWidth="2" />
          </g>
        </g>
        <g className="onion-face">
          <path className="onion-brows" fill="none" strokeWidth="5" d="M26 54q14-1 23-13m22 0q9 12 23 13" />
          {[40, 80].map(x => (
            <g key={x} transform={`translate(${x} 70)`}>
              <ellipse rx="16" ry="15" fill="#fff9ed" strokeWidth="3" />
              <circle cx={x < 60 ? 3 : -3} cy="-2" r="12" stroke="none" />
              <circle cx="-2" cy="-7" r="4" fill="white" stroke="none" />
              <circle cx="5" cy="-1" r="2" fill="white" stroke="none" />
              <path fill="#54dbff" strokeWidth="1.7" d="M-14 5q7-4 14 0t14 0q-3 10-14 10T-14 5Z" />
              <path d="m-10 18-2 3m7-3-2 3" stroke="#d34f87" strokeWidth="2.5" />
            </g>
          ))}
          <path className="onion-lip" d="M49 96q11-14 22 0-10-4-11 0-3-4-11 0Z" strokeWidth="3" />
          <g className="onion-tear">
            <path fill="#35cfff" strokeWidth="2.5" d="M93 76c0 5 6 8 6 13a6 6 0 1 1-12 0c0-5 6-8 6-13Z" />
            <path d="m91 87-1 2" stroke="white" strokeWidth="2" />
          </g>
        </g>
      </g>
    </svg>
  )
}
