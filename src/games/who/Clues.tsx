import { useEffect, useRef } from 'react'
import { Lightbulb, Plus, Loader2 } from 'lucide-react'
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
    const list = panel.current
    const latest = list?.lastElementChild
    if (!list || !latest) return
    // Refit on keyboard resize. Long clues start at the first line.
    const fit = () => {
      list.scrollTop = Math.max(0, list.scrollHeight - Math.max(latest.clientHeight, list.clientHeight))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(list)
    return () => observer.disconnect()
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
  return <div className="who-clues flex min-h-0 flex-col">
    <div ref={panel} aria-live="polite" className="who-hints min-h-0 overflow-y-auto overscroll-contain">
      {clues.map((text,i) => <motion.div key={i} initial={reduced ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: .2 }}
        className={i === n-1 ? 'who-current' : 'border-b border-[#eadcc0] pb-3 mb-3'}>
        <div className="mb-1.5 flex items-center gap-1 text-sm font-semibold text-ink-soft">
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
      <div className="who-next">
        <button type="button" disabled={busy} onClick={open} aria-describedby="clue-cost"
          className="inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-sm font-bold">
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Plus aria-hidden className="size-4" />}
          <span><span className="sr-only">اكشف </span>التلميح {labels[n]}</span>
        </button>
        <span id="clue-cost" className="text-xs font-semibold text-ink-soft">هتلعب على {values[n]}</span>
      </div>}
    {round.is_final && editable && <p className="mt-2 text-sm text-ink-soft">
      {round.my_final_stake === 5 ? 'ثبّت إجابتك قبل الوقت ما يخلص عشان متخسرش ٥ نقاط.' : 'ثبّت إجابتك قبل الوقت ما يخلص. رصيدك مش هيتغيّر.'}
    </p>}
    {error && <p role="alert" className="text-sm text-error">{error}</p>}
  </div>
}
