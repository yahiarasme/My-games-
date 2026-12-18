import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ClipboardPaste, EyeOff } from 'lucide-react'
import { incidentText } from '@/lib/incidents'
import type { Incident, PlayerView } from '@/lib/types'

/** Host only, while answering. Advisory: a phone call or a notification looks the same. */
export function HostAlerts({ incidents, players }: { incidents: Incident[] | undefined; players: PlayerView[] }) {
  const reduce = useReducedMotion()
  const byId = new Map(players.map(p => [p.id, p]))
  const rows = (incidents ?? []).filter(i => byId.has(i.player_id))
  if (!rows.length) return null
  return (
    <section aria-label="تنبيهات" className="rounded-(--radius-card) bg-reward/25 p-3 ring-1 ring-reward">
      <h2 className="mb-1 text-sm font-bold">⚠️ تنبيهات ليك بس</h2>
      <ul aria-live="polite" className="flex flex-col gap-1 text-sm">
        <AnimatePresence initial={false}>
          {rows.map(i => (
            <motion.li key={i.player_id + i.kind} className="flex items-center gap-2"
              initial={reduce ? false : { opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
              {i.kind === 'left' ? <EyeOff className="size-4 shrink-0" aria-hidden /> : <ClipboardPaste className="size-4 shrink-0" aria-hidden />}
              <bdi className="font-semibold">{byId.get(i.player_id)!.display_name}</bdi>
              <span className="text-ink-soft">{incidentText(i.kind, i.count)}</span>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </section>
  )
}
