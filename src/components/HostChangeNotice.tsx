import { AnimatePresence, motion } from 'motion/react'
import { Crown } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useFirstSeen } from '@/hooks/useFirstSeen'
import type { RoomSnapshot } from '@/lib/types'

/** Announces an automatic host handover once per tab. */
export function HostChangeNotice({ snap }: { snap: RoomSnapshot }) {
  const at = snap.room.host_transferred_at
  // Only announce handovers that happen while this tab is watching, not old ones found on join.
  const [since] = useState(() => Date.parse(snap.server_now))
  const fresh = !!at && Date.parse(at) >= since - 15_000
  const first = useFirstSeen(fresh ? `host:${snap.room.id}:${at}` : null)
  const [show, setShow] = useState(first)
  useEffect(() => {
    if (!first) return
    const t = window.setTimeout(() => setShow(false), 5_000)
    return () => window.clearTimeout(t)
  }, [first])
  const host = snap.players.find(p => p.id === snap.room.host_player_id)
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-40 flex justify-center px-4">
      <AnimatePresence>
        {show && host && (
          <motion.p initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-white shadow-lg">
            <Crown className="size-4 text-(--yellow)" aria-hidden />
            {snap.me.is_host ? 'الكبير فصل، وإنت بقيت كبير القعدة' : <>الكبير فصل. كبير القعدة دلوقتي: <bdi>{host.display_name}</bdi></>}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}
