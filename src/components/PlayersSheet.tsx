import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { Crown, UserMinus, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import type { RoomSnapshot } from '@/lib/types'

/** Host only: list the room and remove a player, with a second tap to confirm. */
export function PlayersSheet({ snap, refresh, compact = false, small = false }: {
  snap: RoomSnapshot
  refresh: () => Promise<void>
  compact?: boolean
  small?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [confirm, setConfirm] = useState<string | null>(null)
  const { busy, error, run } = useAction(refresh)
  const reduce = useReducedMotion()
  const { room, players, me } = snap

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  if (!me.is_host) return null
  const close = () => { setOpen(false); setConfirm(null) }

  return (
    <>
      {compact ? (
        <button type="button" aria-label="الشلة" onClick={() => setOpen(true)}
          className={small ? 'grid size-9 place-items-center rounded-lg bg-surface ring-1 ring-control active:scale-95'
            : 'grid size-11 place-items-center rounded-xl bg-surface ring-1 ring-control active:scale-95'}>
          <Users aria-hidden className={small ? 'size-4' : 'size-5'} />
        </button>
      ) : (
        <Button size="sm" variant="ghost" className="px-2" onClick={() => setOpen(true)}>
          <Users className="size-4" aria-hidden /> إدارة
        </Button>
      )}
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-40 flex items-end justify-center">
            <motion.button type="button" aria-label="اقفل" onClick={close}
              className="absolute inset-0 bg-ink/40"
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} />
            <motion.section role="dialog" aria-modal="true" aria-labelledby="players-sheet-title"
              className="relative flex max-h-[80dvh] w-full max-w-md flex-col gap-3 rounded-t-3xl bg-surface p-4 pb-[max(env(safe-area-inset-bottom),1rem)] shadow-xl"
              initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }}
              exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}>
              <header className="flex items-center justify-between">
                <h2 id="players-sheet-title" className="text-lg font-bold">
                  الشلة <span className="num text-ink-soft">({players.length})</span>
                </h2>
                <button type="button" aria-label="اقفل" onClick={close} className="grid size-11 place-items-center rounded-xl">
                  <X aria-hidden />
                </button>
              </header>
              {error && <p role="alert" className="text-center text-sm text-error">{error}</p>}
              <ul className="-mx-1 flex flex-col overflow-y-auto">
                {players.map(p => {
                  const host = p.id === room.host_player_id
                  const asking = confirm === p.id
                  return (
                    <li key={p.id} className="flex min-h-14 items-center gap-3 px-1">
                      <PlayerAvatar avatar={p.avatar} seed={p.id} size="sm" />
                      <bdi className="min-w-0 flex-1 truncate font-semibold">{p.display_name}</bdi>
                      {host ? (
                        <span className="flex items-center gap-1 rounded-full bg-reward px-2 text-xs font-bold">
                          <Crown className="size-3.5" aria-hidden /> كبير القعدة
                        </span>
                      ) : asking ? (
                        <span className="flex gap-1">
                          <Button size="sm" variant="ghost" className="px-3" disabled={busy} onClick={() => setConfirm(null)}>لأ</Button>
                          <Button size="sm" variant="dark" className="px-3" disabled={busy}
                            onClick={() => run(async () => { await api.removePlayer(room.id, p.id); setConfirm(null) })}>
                            أيوه، شيل
                          </Button>
                        </span>
                      ) : (
                        <Button size="sm" variant="secondary" className="px-3" aria-label={`شيل ${p.display_name} من الأوضة`}
                          onClick={() => setConfirm(p.id)}>
                          <UserMinus className="size-4" aria-hidden /> شيل
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
              <p className="text-center text-xs text-ink-soft">اللي يتشال مش هيقدر يرجع الأوضة دي تاني.</p>
            </motion.section>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
