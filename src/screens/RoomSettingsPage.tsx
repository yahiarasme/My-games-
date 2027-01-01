import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { GameOptionsForm } from '@/components/GameOptionsForm'
import { GameInfo, GameLibrary } from '@/components/GameLibrary'
import { CloseRoom, PlayersManager, TestBots } from '@/components/HostSettings'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import { navigate, roomPath } from '@/lib/router'
import type { GameOptions, LibraryGame, RoomSnapshot } from '@/lib/types'

export function RoomSettingsPage({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const { room } = snap
  const { settings } = room
  const [draft, setDraft] = useState<GameOptions>(() => ({
    rounds: settings.rounds,
    seconds: settings.answer_seconds,
  }))
  const { busy, error, run } = useAction()
  const [picking, setPicking] = useState(false)
  const pick = (game: LibraryGame) =>
    run(async () => {
      if (game.id === settings.library_id) return setPicking(false)
      const next = { rounds: Math.min(game.questions, 5), seconds: game.game_type === 'who_am_i' ? 45 : draft.seconds }
      await api.changeGame(room.id, game.id, next.rounds, next.seconds)
      setDraft(next)
      await refresh()
      setPicking(false)
      window.scrollTo(0, 0)
    })
  const close = () => navigate(roomPath(room.code), { replace: true })
  const save = () =>
    run(async () => {
      await api.updateSettings(room.id, room.game_type, draft.rounds, draft.seconds)
      await refresh()
      close()
    })

  if (picking)
    return (
      <Screen brand="library">
        <header className="flex items-center gap-3">
          <Button size="icon" variant="secondary" disabled={busy} aria-label="ارجع" onClick={() => setPicking(false)}>
            <ArrowRight size={20} />
          </Button>
          <h1 className="text-xl font-bold">نلعب إيه؟</h1>
        </header>
        <p className="text-sm text-ink-soft">اللاعبين هيفضلوا في الأوضة زي ما هما.</p>
        {error && (
          <p role="alert" className="text-center text-sm text-error">
            {error}
          </p>
        )}
        <GameLibrary
          load={api.library}
          render={(item) => (
            <button
              key={item.id}
              aria-label={item.name}
              disabled={busy}
              className="game-choice min-w-0 rounded-2xl bg-surface p-4 disabled:opacity-60"
              onClick={() => pick(item)}
            >
              <GameInfo game={item} />
            </button>
          )}
        />
      </Screen>
    )

  return (
    <Screen brand="setup"
      screenKey="settings"
      footer={
        <div className="flex flex-col gap-2">
          {error && (
            <p role="alert" className="text-center text-sm text-error">
              {error}
            </p>
          )}
          <Button block disabled={busy} onClick={save}>
            {busy ? 'بنحفظ…' : 'احفظ التغييرات'}
          </Button>
        </div>
      }
    >
      <header className="flex items-center gap-3">
        <Button size="icon" variant="secondary" disabled={busy} aria-label="ارجع من غير ما تحفظ" onClick={close}>
          <ArrowRight size={20} />
        </Button>
        <h1 className="text-xl font-bold">إعدادات الأوضة</h1>
      </header>
      <Card className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs text-ink-soft">اللعبة الحالية</p>
          <p className="break-words font-bold">{settings.library_name}</p>
        </div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => setPicking(true)}>
          غيّر اللعبة
        </Button>
      </Card>
      <GameOptionsForm who={room.game_type === 'who_am_i'} count={settings.library_count ?? 10} options={draft} onChange={setDraft} disabled={busy} />
      <TestBots snap={snap} refresh={refresh} />
      <PlayersManager snap={snap} refresh={refresh} />
      <CloseRoom snap={snap} refresh={refresh} />
    </Screen>
  )
}
