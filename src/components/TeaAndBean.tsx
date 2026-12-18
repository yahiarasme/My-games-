const ink = {
  width: 23, height: 23, viewBox: '0 0 120 120', fill: '#142343', stroke: '#142343', strokeWidth: 4,
  strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
} as const

export function TeaSticker() {
  return (
    <svg {...ink}>
      <path fill="#fff7df" d="M12 30h77l-9 75q-30 11-59 0Z" />
      <path fill="#e65b23" stroke="none" d="M18 42h65l-7 59q-25 8-51 0Z" />
      <path stroke="#ffb44b" d="M25 47l4 30" />
      <path fill="#fff2d5" d="M7 35Q0 13 25 12Q42 0 62 12Q95 5 94 37L88 43Q51 32 13 44Z" />
      <path fill="none" d="M9 36Q37 15 68 12M28 12Q64 16 91 38M22 41Q44 27 56 25" />
      <ellipse cx="36" cy="58" rx="4" ry="7" stroke="none" />
      <path fill="none" d="M54 58q7-9 14-1M29 48l10-2M39 88q9 4 15-2" />
      <path d="M47 72Q37 61 32 72Q25 79 20 69Q21 87 47 78Q69 86 73 68Q65 78 59 70Q53 64 47 72Z" />
      <g className="tea-like">
        <path fill="#ffcf64" d="M75 84Q88 73 89 57Q91 49 97 54Q103 59 99 74L110 74Q118 75 115 85L111 101Q109 108 100 108L76 105Z" />
        <path fill="none" d="M114 85h-10m8 10h-9M85 44l-4-6m17 5 2-8m7 14 7-4" />
        <rect x="66" y="80" width="13" height="28" rx="4" fill="#74c9ff" />
      </g>
    </svg>
  )
}

export function BeanSticker() {
  return (
    <svg {...ink}>
      <path fill="#b86138" d="M77 13C37-3 3 31 6 72s47 53 68 30c16-18-6-28 10-42 19-15 12-39-7-47Z" />
      <path fill="#efa75e" stroke="none" d="M75 18C42 5 10 31 11 69s48 43 57 27c9-13-10-27 12-41 14-10 10-30-5-37Z" />
      <path fill="none" d="M18 35q8-9 18-4M56 23l17 5M43 52q4-5 9 0" />
      <g fill="white">
        <circle cx="28" cy="53" r="15" /><circle cx="67" cy="49" r="15" />
      </g>
      <circle cx="33" cy="50" r="4" /><circle cx="72" cy="46" r="4" />
      <g className="bean-talk"><path d="M29 75Q49 78 62 68Q59 93 44 92Q34 91 29 75Z" />
      <path stroke="#ff8b87" d="M41 86l8-2" /></g>
      <g className="bean-lecture">
        <path fill="#ffcf64" d="M86 99Q75 91 80 79L86 69Q89 65 95 69L95 44Q95 34 102 36Q108 37 106 47L106 72Q119 74 114 90Q110 104 97 103Z" />
        <path fill="none" d="M84 74l11 6-6 8m16-14-3 9M102 25l2-10m5 14 7-5" />
        <path fill="#74c9ff" d="M81 96l25 6-4 12-25-6Z" />
      </g>
    </svg>
  )
}
