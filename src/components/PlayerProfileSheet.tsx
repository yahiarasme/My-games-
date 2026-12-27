import { EntranceReplay } from '@/entrance/Entrance'
import { getEntrance } from '@/entrance/registry'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, X } from 'lucide-react'
import { BadgeMedal } from '@/components/BadgeMedal'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Button } from '@/components/ui/button'
import { gameMeta } from '@/games/registry'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { formatNumber } from '@/lib/numbers'
import {
  favoriteGame,
  earnedBadges, evaluateTracks, matchCount, MAX_TIER, playerTitle, TIER_NAMES, TOTAL_BADGES, winRate,
  type RoomPlayerProfile,
} from '@/lib/profileStats'
import { navigate } from '@/lib/router'
import type { GameTypeId, PlayerView } from '@/lib/types'

/**
 * Read-only profile of a player in the same room: name, avatar, a few aggregates and badges.
 * Opens from the lobby and the final standings. The server checks that both are in this room.
 */
export function PlayerProfileSheet({ roomId, player, onClose, entranceBusy }: {
  entranceBusy?: boolean
  roomId: string
  /** Snapshot entry, shown at once while the profile loads. */
  player: PlayerView
  onClose: () => void
}) {
  const [data, setData] = useState<RoomPlayerProfile | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const close = useRef<HTMLButtonElement>(null)
  const portrait = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let alive = true
    api.roomPlayerProfile(roomId, player.id)
      .then(p => { if (alive) { setData(p); setError(null) } })
      .catch(e => { if (alive) setError(errorMessage(e)) })
    return () => { alive = false }
  }, [roomId, player.id, attempt])

  useEffect(() => {
    close.current?.focus()
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const tracks = data ? evaluateTracks(data.stats) : null
  const favorite = data ? favoriteGame(data.stats) : null
  const earned = tracks ? earnedBadges(tracks).length : 0
  const name = data?.display_name ?? player.display_name
  const avatar = data?.avatar ?? player.avatar

  return <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50" onClick={onClose}
    initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
    <motion.div role="dialog" aria-modal="true" aria-labelledby="player-sheet-title" onClick={e => e.stopPropagation()}
      className="flex max-h-[88dvh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[max(env(safe-area-inset-bottom),1.25rem)]"
      initial={{ y: 80 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: 'spring', stiffness: 320, damping: 30 }}>
      <div className="flex items-start gap-3">
        <span ref={portrait} className="flex shrink-0"><PlayerAvatar avatar={avatar} seed={player.id} size="lg" className="portrait shrink-0" /></span>
        <div className="min-w-0 flex-1 pt-1">
          <h2 id="player-sheet-title" className="truncate text-xl font-bold">{name}</h2>
          <p className="mt-1 inline-block rounded-full bg-reward px-3 py-0.5 text-sm font-bold">
            {tracks ? playerTitle(tracks) : '…'}
          </p>
        </div>
        <Button ref={close} variant="ghost" size="icon" onClick={onClose} aria-label="اقفل"><X size={20}/></Button>
      </div>

      {entranceBusy !== undefined && player.lobby_entrance && getEntrance(player.lobby_entrance)
        && <EntranceReplay key={player.lobby_entrance} sku={player.lobby_entrance} player={player} busy={entranceBusy} landing={portrait} />}
      {error && <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl bg-error/10 p-3">
        <p className="text-sm">{error}</p>
        <Button variant="secondary" size="sm" onClick={() => { setError(null); setAttempt(a => a + 1) }}>جرّب تاني</Button>
      </div>}
      {!data && !error && <div aria-busy="true" className="h-48 animate-pulse rounded-2xl bg-bg"><span className="sr-only">بنحمّل البروفايل…</span></div>}

      {data && tracks && <>
        <dl className="grid grid-cols-3 gap-2 text-center">
          <Stat label={data.stats.matches === 1 ? 'ماتش' : 'ماتشات'} value={formatNumber(data.stats.matches)} />
          <Stat label="فوز" value={formatNumber(data.stats.wins)} />
          <Stat label="نسبة الفوز" value={`${formatNumber(winRate(data.stats))}%`} />
        </dl>

        <section aria-labelledby="player-sheet-badges" className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between">
            <h3 id="player-sheet-badges" className="font-bold">الشارات</h3>
            <span className="text-sm text-ink-soft tabular-nums">{formatNumber(earned)}/{formatNumber(TOTAL_BADGES)}</span>
          </div>
          {data.stats.matches === 0
            ? <p className="rounded-2xl bg-bg p-3 text-center text-sm text-ink-soft">
                {data.is_me ? 'لسه ملعبتش ولا ماتش للآخر.' : 'لسه ملعبش ولا ماتش للآخر. الماتش ده ممكن يبقى أوله!'}
              </p>
            : <ul className="grid grid-cols-5 gap-1">
                {tracks.map(t => <li key={t.id} className="flex flex-col items-center gap-1 text-center"
                  aria-label={`${t.title}، ${t.tier ? TIER_NAMES[t.tier] : 'لسه مقفولة'}`}>
                  <BadgeMedal track={t.id} tier={t.tier} size={48} />
                  <span className="line-clamp-2 text-[11px] leading-tight font-semibold" aria-hidden>{t.title}</span>
                  <span className="flex gap-0.5" aria-hidden>
                    {Array.from({ length: MAX_TIER }, (_, i) => <span key={i}
                      className={cn('h-1 w-2 rounded-full', i < t.tier ? 'bg-ink' : 'bg-ink/15')} />)}
                  </span>
                </li>)}
              </ul>}
          {data.stats.matches > 0 && <p className="text-xs text-ink-soft">
            {data.is_me ? 'لعبت' : 'لعب'} {matchCount(data.stats.matches)} للآخر{data.stats.best_win_streak > 1
              ? `، وأطول سلسلة فوز ${formatNumber(data.stats.best_win_streak)}` : ''}.
            {favorite && ` ${data.is_me ? 'لعبتك المفضلة' : 'لعبته المفضلة'}: ${gameMeta(favorite as GameTypeId).name}.`}
          </p>}
        </section>

        {data.is_me && <Button variant="secondary" block onClick={() => navigate('/profile')}>
          بروفايلي كامل <ChevronLeft size={18}/>
        </Button>}
      </>}
    </motion.div>
  </motion.div>
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="flex flex-col-reverse rounded-2xl bg-bg p-2">
    <dt className="text-xs text-ink-soft">{label}</dt>
    <dd className="text-xl font-bold tabular-nums">{value}</dd>
  </div>
}
