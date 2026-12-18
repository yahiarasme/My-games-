import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { GameOptionsForm } from '@/components/GameOptionsForm'
import { PlayersManager } from '@/components/HostSettings'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { useAction } from '@/hooks/useAction'
import { api } from '@/lib/api'
import { navigate, roomPath } from '@/lib/router'
import type { GameOptions, RoomSnapshot } from '@/lib/types'

export function RoomSettingsPage({ snap, refresh }: { snap: RoomSnapshot; refresh: () => Promise<void> }) {
  const { room } = snap
  const { settings } = room
  const [draft, setDraft] = useState<GameOptions>(() => ({
    rounds: settings.rounds,
    seconds: settings.answer_seconds,
  }))
  const { busy, error, run } = useAction()
  const close = () => navigate(roomPath(room.code), { replace: true })
  const save = () =>
    run(async () => {
      await api.updateSettings(room.id, room.game_type, draft.rounds, draft.seconds)
      await refresh()
      close()
    })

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
      <p className="break-words text-ink-soft">{settings.library_name}</p>
      <GameOptionsForm count={settings.library_count ?? 10} options={draft} onChange={setDraft} disabled={busy} />
      <PlayersManager snap={snap} refresh={refresh} />
    </Screen>
  )
}
