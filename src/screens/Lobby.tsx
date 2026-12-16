import { Crown } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { Brand } from '@/components/Brand'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { RoomCode } from '@/components/RoomCode'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { GAMES, gameMeta } from '@/games/registry'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { RoomSnapshot } from '@/lib/types'

const ROUND_OPTIONS = [3, 5, 10]
const SECOND_OPTIONS = [20, 30, 45, 60]

function Chips({
  label,
  options,
  value,
  suffix,
  disabled,
  onPick,
}: {
  label: string
  options: number[]
  value: number
  suffix: string
  disabled: boolean
  onPick: (v: number) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium text-ink-soft">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o}
            type="button"
            disabled={disabled}
            aria-pressed={value === o}
            onClick={() => onPick(o)}
            className={cn(
              'min-h-11 min-w-16 rounded-xl px-3 text-sm font-semibold ring-1 transition disabled:opacity-60',
              value === o ? 'bg-ink text-white ring-ink' : 'bg-bg ring-line',
            )}
          >
            <span className="num">{o}</span> {suffix}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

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

  const save = (patch: Partial<{ game: typeof room.game_type; rounds: number; seconds: number }>) =>
    run(() =>
      api.updateSettings(
        room.id,
        patch.game ?? room.game_type,
        patch.rounds ?? room.settings.rounds,
        patch.seconds ?? room.settings.answer_seconds,
      ),
    )

  return (
    <Screen
      screenKey="lobby"
      footer={
        isHost ? (
          <div className="flex flex-col gap-2">
            {error && (
              <p role="alert" className="text-center text-sm text-error">
                {error}
              </p>
            )}
            <Button block onClick={() => run(() => api.startGame(room.id))} disabled={busy}>
              {busy ? 'لحظة…' : players.length < 2 ? 'ابدأ (يمكنك التجربة وحدك)' : 'ابدأ اللعب'}
            </Button>
          </div>
        ) : (
          <p className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-surface text-ink-soft ring-1 ring-line">
            بانتظار المضيف ليبدأ اللعبة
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
        <span className="rounded-full bg-surface px-3 py-1 text-sm ring-1 ring-line">{isHost ? 'أنت المضيف' : 'لاعب'}</span>
      </header>

      <RoomCode code={room.code} />

      <Card className="flex flex-col gap-3">
        <h2 className="font-bold">
          اللاعبون <span className="num text-ink-soft">({players.length}/20)</span>
        </h2>
        <ul className="grid grid-cols-4 gap-3">
          <AnimatePresence initial={false}>
            {players.map((p) => (
              <motion.li
                key={p.id}
                layout
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ type: 'spring', stiffness: 500, damping: 26 }}
                className="flex flex-col items-center gap-1"
              >
                <span className="relative">
                  <PlayerAvatar avatar={p.avatar} seed={p.id} online={showPresence ? online.has(p.id) : undefined} />
                  {p.id === room.host_player_id && (
                    <Crown className="absolute -top-2 -end-1 size-5 fill-reward text-ink" aria-label="المضيف" />
                  )}
                </span>
                <span className={cn('w-full truncate text-center text-xs', p.id === me.player_id && 'font-bold')}>
                  {p.display_name}
                </span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </Card>

      <Card className="flex flex-col gap-5">
        <h2 className="font-bold">اللعبة</h2>
        {isHost ? (
          <>
            <div className="grid grid-cols-3 gap-2">
              {GAMES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={!g.available || busy}
                  aria-pressed={room.game_type === g.id}
                  onClick={() => save({ game: g.id })}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-2xl p-3 text-center ring-1 transition disabled:cursor-not-allowed',
                    room.game_type === g.id ? 'ring-2 ring-ink' : 'ring-line',
                    !g.available && 'opacity-50',
                  )}
                  style={{ backgroundColor: `color-mix(in oklab, ${g.accent} 18%, white)` }}
                >
                  <span className="text-2xl" aria-hidden>
                    {g.emoji}
                  </span>
                  <span className="text-xs font-bold">{g.name}</span>
                  {!g.available && <span className="text-[11px] text-ink-soft">قريبًا</span>}
                </button>
              ))}
            </div>
            <Chips
              label="عدد الجولات"
              options={ROUND_OPTIONS}
              value={room.settings.rounds}
              suffix="جولات"
              disabled={busy}
              onPick={(v) => save({ rounds: v })}
            />
            <Chips
              label="وقت الإجابة"
              options={SECOND_OPTIONS}
              value={room.settings.answer_seconds}
              suffix="ث"
              disabled={busy}
              onPick={(v) => save({ seconds: v })}
            />
          </>
        ) : (
          <div className="flex items-center gap-3">
            <span className="text-3xl" aria-hidden>
              {game.emoji}
            </span>
            <div className="flex flex-col">
              <span className="font-bold">{game.name}</span>
              <span className="text-sm text-ink-soft">
                <span className="num">{room.settings.rounds}</span> جولات ·{' '}
                <span className="num">{room.settings.answer_seconds}</span> ثانية لكل سؤال
              </span>
            </div>
          </div>
        )}
        <p className="text-sm leading-relaxed text-ink-soft">{game.tagline}</p>
      </Card>
    </Screen>
  )
}
