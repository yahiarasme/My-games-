/** The shop cards share the winner's step: what is sold happens on the podium. `y` is its top edge in a 300 box. */
export function Step({ y, ink }: { y: number; ink: string }) {
  return (
    <g stroke={ink} strokeWidth="6" strokeLinejoin="round">
      <path d={`M-10 310V${y + 46}Q-10 ${y + 34} 6 ${y + 34}H60V310ZM240 310V${y + 62}H294Q310 ${y + 62} 310 ${y + 74}V310Z`} fill="#6cc3f5" />
      <path d={`M56 310V${y + 18}Q56 ${y} 74 ${y}H226Q244 ${y} 244 ${y + 18}V310Z`} fill="#f9e900" />
      <path d={`M143 ${y + 34}L156 ${y + 22}V${y + 62}M144 ${y + 62}H168`} fill="none" strokeWidth="9" strokeLinecap="round" />
    </g>
  )
}
