import { LobbyEntrance } from '@/entrance/Entrance'
import { SoundButton } from '@/components/RoomSound'
import { Clock3, Crown, Layers, Settings } from 'lucide-react'
import { useEffect, useState } from 'react'
import { navigate, roomPath, useRoute } from '@/lib/router'
import { RoomSettingsPage } from './RoomSettingsPage'
import { AnimatePresence, motion } from 'motion/react'
import { GameInfo } from '@/components/GameLibrary'
import { Brand } from '@/components/Brand'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import { FAKKA_ON } from '@/economy/fakka'
import { PlayerProfileSheet } from '@/components/PlayerProfileSheet'
import { RoomCode } from '@/components/RoomCode'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { gameMeta } from '@/games/registry'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { PlayerView, RoomSnapshot } from '@/lib/types'

export function Lobby({
  snap,
  online,
  refresh,
}: {
  snap: RoomSnapshot
  online: ReadonlySet<string>
  refresh: () => Promise<void>
}) {
  const { room, me, players } = snap
  const isHost = me.is_host
  const { busy, error, run } = useAction(refresh)
  const game = gameMeta(room.game_type)
  const showPresence = online.size > 0

  const route = useRoute()
  const [viewing, setViewing] = useState<PlayerView | null>(null)
  const [card, setCard] = useState<Awaited<ReturnType<typeof api.gameCard>> | null>(null)
  const id = room.settings.library_id
  useEffect(() => {
    if (!id) return
    let active = true
    api
      .gameCard(id)
      .then((data) => {
        if (active) setCard(data)
      })
      .catch(() => {
        // Keep the game's icon if the cover is unavailable.
      })
    return () => {
      active = false
    }
  }, [id])

  if (isHost && route.name === 'room' && route.settings) {
    return <RoomSettingsPage snap={snap} refresh={refresh} />
  }
  const start = () => run(async () => {
    // Older lobbies can retain a filter across replays, even without a settings edit.
    const { rounds, answer_seconds, difficulties } = room.settings
    if (difficulties?.length) {
      await api.updateSettings(room.id, room.game_type, rounds, answer_seconds)
    }
    await api.startGame(room.id)
  })
  const name = room.settings.library_name ?? game.name

  return (
    <Screen brand="lobby"
      screenKey="lobby"
      footer={
        isHost ? (
          <div className="flex flex-col gap-2 pe-17">
            {error && (
              <p role="alert" className="text-center text-sm text-error">
                {error}
              </p>
            )}
            <Button block onClick={start} disabled={busy}>
              {busy ? 'لحظة…' : players.length < 2 ? 'نجرّب لوحدنا؟' : 'يلا نبدأ'}
            </Button>
          </div>
        ) : (
          <p className="me-17 flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-surface text-ink-soft ring-1 ring-line">
            مستنيين الكبير يبدأ
            <span className="inline-flex gap-1" aria-hidden>
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="size-1.5 rounded-full bg-ink-soft"
                  animate={{ opacity: [0.3, 1, 0.3] }}
                  transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </span>
          </p>
        )
      }
    >
      <header className="flex items-center justify-between pt-2">
        <Brand compact />
        <SoundButton />
        {isHost && (
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => navigate(roomPath(room.code) + '/settings')}>
            <Settings size={17} aria-hidden /> الإعدادات
          </Button>
        )}
      </header>

      <Card>
        {card?.id ? (
          <GameInfo game={card} detail />
        ) : (
          <div className="flex items-center gap-3">
            {card?.cover ? (
              <img src={card.cover} alt="غلاف اللعبة" className="size-20 shrink-0 rounded-3xl object-cover" />
            ) : (
              <span aria-hidden className="grid size-20 shrink-0 place-items-center rounded-3xl bg-blue/15 text-4xl">
                {game.emoji}
              </span>
            )}
            <h2 className="text-lg font-bold break-words">{name}</h2>
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-line pt-3 text-sm">
          <span className="font-semibold">الأوضة دي</span>
          <span className="flex items-center gap-1 text-ink-soft">
            <Layers size={15} aria-hidden />
            {room.settings.rounds} {room.settings.rounds < 3 || room.settings.rounds > 10 ? 'سؤال' : 'أسئلة'}
          </span>
          <span className="flex items-center gap-1 text-ink-soft">
            <Clock3 size={15} aria-hidden />
            {room.settings.answer_seconds} ثانية
          </span>
        </div>
      </Card>

      <RoomCode code={room.code} />

      <Card className="flex flex-col gap-3">
        <h2 className="font-bold">
          الشلة <span className="num text-ink-soft">({players.length}/20)</span>
        </h2>
        <ul className="-my-1 flex flex-col divide-y divide-line">
          <AnimatePresence initial={false}>
            {players.map((p) => (
              <motion.li
                key={p.id}
                layout="position"
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 24 }}
                transition={{ type: 'spring', stiffness: 500, damping: 34 }}
              >
                <button type="button" onClick={() => setViewing(p)} aria-label={`بروفايل ${p.display_name}`}
                  className="flex min-h-13 w-full min-w-0 items-center gap-3 rounded-xl text-start">
                  {/* Fixed cell so names line up with or without a frame. */}
                  <span className="grid w-12 shrink-0 place-items-center">
                    <span id={'ride-to-' + p.id} className="relative flex">
                      <AvatarFrame frameId={FAKKA_ON ? p.frame : null}>
                        <PlayerAvatar celebrate size="sm" avatar={p.avatar} seed={p.id} online={showPresence ? online.has(p.id) : undefined} />
                      </AvatarFrame>
                      {p.id === room.host_player_id && (
                        <span role="img" aria-label="كبير القعدة" title="كبير القعدة"
                          className="absolute -top-1.5 -end-1.5 z-10 grid size-5 place-items-center rounded-full bg-reward text-ink ring-2 ring-surface">
                          <Crown size={13} strokeWidth={2.5} aria-hidden />
                        </span>
                      )}
                    </span>
                  </span>
                  <span title={p.display_name} className={cn('min-w-0 flex-1 truncate text-sm', p.id === me.player_id && 'font-bold')}>
                    {p.display_name}
                  </span>
                  {FAKKA_ON && p.title && <TitleTag title={p.title} className="max-w-1/2 shrink-0" />}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <p className="border-t border-line pt-3 text-center text-xs text-ink-soft">
          👀 وإنت بتجاوب، كبير القعدة هيعرف لو خرجت من الصفحة أو لصقت إجابة.
        </p>
      </Card>
      {FAKKA_ON && <LobbyEntrance key={room.id} snap={snap} />}
      <AnimatePresence>
        {viewing && <PlayerProfileSheet key={viewing.id} roomId={room.id} player={viewing} onClose={() => setViewing(null)} />}
      </AnimatePresence>
    </Screen>
  )
}
