import { useEffect, useRef } from 'react'
import { Lightbulb, LockKeyhole, Loader2 } from 'lucide-react'
import { motion, useReducedMotion } from 'motion/react'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import type { RoundView } from '@/lib/types'

type Props = { round: RoundView; editable: boolean; refresh: () => Promise<void>; setOpening: (value: boolean) => void }
const labels = ['الأول', 'التاني', 'التالت']
const values = ['٣ نقاط', 'نقطتين', 'نقطة']

export function Clues({ round, editable, refresh, setOpening }: Props) {
  const { busy, error, run } = useAction()
  const reduced = useReducedMotion()
  const panel = useRef<HTMLDivElement>(null)
  const clues = round.question.clues ?? []
  const n = clues.length
  useEffect(() => {
    if (panel.current) panel.current.scrollTop = panel.current.scrollHeight
  }, [n])
  async function open() {
    if (busy || !editable || round.is_final || n >= 3) return
    setOpening(true)
    try {
      await run(async () => {
        try { await api.revealClue(round.id, n) }
        finally { await refresh() }
      })
    } finally { setOpening(false) }
  }
  return <div className="who-clues grid gap-3">
    <div ref={panel} aria-live="polite" className="grid max-h-[max(6rem,calc(var(--visible-height,100dvh)-22rem))] gap-2 overflow-y-auto overscroll-contain">
      {clues.map((text,i) => <motion.div key={i} initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}
        className={i === n-1 ? 'rounded-2xl bg-[#fff6e5] p-4' : 'border-b border-line px-2 pb-3'}>
        <div className="mb-2 flex items-center gap-1 text-sm font-semibold text-ink-soft">
          <Lightbulb className="size-4" aria-hidden />{round.is_final ? 'تلميح واحد بس' : 'التلميح ' + labels[i]}
          {round.is_final && round.my_final_stake != null &&
            <span className="ms-auto rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">
              {round.my_final_stake === 5 ? 'مخاطرة · ±٥' : 'في السليم · ٠'}
            </span>}
          {!round.is_final && i === n-1 && <span className="ms-auto rounded-full bg-[#f9e900] px-3 py-1 font-bold text-ink">{values[i]}</span>}
        </div>
        <p className={i === n-1 ? 'text-xl leading-relaxed font-bold wrap-anywhere' : 'text-base wrap-anywhere'}>{text}</p>
      </motion.div>)}
    </div>
    {editable && !round.is_final && n > 0 && n < 3 &&
      <button disabled={busy} onClick={open} className="flex min-h-12 items-center gap-2 rounded-xl border-2 border-ink px-3 py-2 text-sm font-bold">
        {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <LockKeyhole aria-hidden className="size-4" />}
        اكشف التلميح {labels[n]}<span className="ms-auto text-xs font-medium">هتلعب على {values[n]}</span>
      </button>}
    {editable && n === 1 && !round.is_final &&
      <div className="flex min-h-11 items-center gap-2 rounded-xl border border-dashed border-control px-3 text-sm text-ink-soft">
        <LockKeyhole aria-hidden className="size-4" />التلميح التالت<span className="ms-auto text-xs">نقطة واحدة</span>
      </div>}
    {round.is_final && editable && <p className="text-center text-sm text-ink-soft">
      {round.my_final_stake === 5 ? 'ثبّت إجابتك قبل الوقت ما يخلص عشان متخسرش ٥ نقاط.' : 'ثبّت إجابتك قبل الوقت ما يخلص. رصيدك مش هيتغيّر.'}
    </p>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
  </div>
}
