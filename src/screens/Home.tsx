import { LegalFooter } from '@/components/LegalFooter'
import { ArrowLeft, ArrowRight, Crown, Ticket } from 'lucide-react'
import { GameInfo, GameLibrary } from '@/components/GameLibrary'
import { GameOptionsForm } from '@/components/GameOptionsForm'
import type { GameOptions, LibraryGame } from '@/lib/types'
import { useState } from 'react'
import { Brand } from '@/components/Brand'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { AvatarFrame } from '@/components/AvatarFrame'
import { WalletBalance } from '@/economy/WalletBalance'
import { FAKKA_ON } from '@/economy/fakka'
import { useMyFrame } from '@/economy/useMyFrame'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { Friends } from '@/components/Character'
import type { PlayerProfile } from '@/lib/identity'
import { navigate, roomPath } from '@/lib/router'

export function Home({ mode, profile, isGuest = true }: { mode: 'home' | 'host' | 'join'; profile: PlayerProfile; isGuest?: boolean }) {
  const myFrame = useMyFrame(FAKKA_ON)
  const [game, setGame] = useState<LibraryGame | null>(null)
  const [options, setOptions] = useState<GameOptions>({ rounds: 5, seconds: 30 })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cleanCode = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
  const canSubmit = game !== null || cleanCode.length === 6

  const submit = async () => {
    if (!canSubmit || busy) return
    setBusy(true)
    setError(null)
    try {
      const res = game
        ? await api.createRoom(game.id, options)
        : await api.joinRoom(cleanCode)
      navigate(roomPath(res.code))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (mode === 'home')
    return (
      <Screen brand="home">
        <header className="flex items-center justify-between gap-2 pt-1">
          <Brand compact />
          <div className="flex-1" />
          <WalletBalance isGuest={isGuest} />
          <button onClick={() => navigate('/profile')} aria-label="بروفايلي" className="flex min-w-0 items-center gap-2 rounded-2xl bg-surface p-1 pe-3 ring-2 ring-ink">
            <AvatarFrame frameId={myFrame}><PlayerAvatar avatar={profile.avatar} seed={profile.id} size="sm" /></AvatarFrame>
            <span className="max-w-28 truncate text-[13px] font-semibold">{profile.display_name}</span>
          </button>
        </header>
        <div className="flex flex-1 flex-col justify-center gap-4 py-2">
          <Friends />
          <h1 className="text-center font-extrabold">نلعب إيه النهارده؟</h1>
          <p className="mb-2 text-center text-[13px] text-ink-soft">كل واحد يمسك موبايله ويلا بينا!</p>
        </div>
        <div className="flex flex-col gap-4">
          {(
            [
              ['/host', 'لمّ الشلة', 'اختار لعبة وابعت الكود لصحابك', Crown, 'bg-primary'],
              ['/join', 'ادخل مع صحابك', 'معاك كود؟ اكتبه وادخل', Ticket, 'bg-ink text-surface'],
            ] as const
          ).map(([path, title, hint, Icon, color]) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              aria-label={title}
              className={
                'entry flex items-center gap-3 rounded-2xl p-3 text-start ' + color
              }
            >
              <span className="grid size-10 shrink-0 -rotate-6 place-items-center rounded-xl bg-surface text-ink">
                <Icon size={25} />
              </span>
              <span className="flex-1">
                <strong className="block text-lg">{title}</strong>
                <span className="mt-1 block text-xs font-medium leading-relaxed">{hint}</span>
              </span>
              <ArrowLeft size={20} />
            </button>
          ))}
        </div>
        <LegalFooter compact />
      </Screen>
    )

  const back = (
    <header className="flex items-center justify-between pt-2">
      <Button
        size="sm"
        variant="ghost"
        disabled={busy}
        onClick={() => {
          if (game) {
            setGame(null)
            setError(null)
          } else navigate('/')
        }}
      >
        <ArrowRight size={18} /> رجوع
      </Button>
      <Brand compact />
    </header>
  )

  const browsing = mode === 'host' && !game
  return (
    <Screen
      brand={browsing ? 'library' : 'setup'}
      footer={
        browsing ? undefined : (
          <Button block onClick={submit} disabled={!canSubmit || busy}>
            {busy ? 'لحظة…' : game ? 'يلا بينا' : 'ادخل الأوضة'}
          </Button>
        )
      }
    >
      {back}
      {mode === 'host' && (
        <div className={browsing ? 'flex flex-col gap-4' : 'hidden'}>
          <h1 className="text-2xl font-bold">هنلعب إيه؟</h1>
          <GameLibrary
            load={api.library}
            render={(item) => (
              <button
                key={item.id}
                aria-label={item.name}
                className="game-choice min-w-0 rounded-2xl bg-surface p-4"
                onClick={() => {
                  setGame(item)
                  setOptions({ rounds: Math.min(item.questions, 5), seconds: item.game_type === 'who_am_i' ? 45 : 30 })
                  window.scrollTo(0, 0)
                }}
              >
                <GameInfo game={item} />
              </button>
            )}
          />
        </div>
      )}
      {!browsing && (
        <>
          <h1 className="text-2xl font-bold">{game ? 'ظبّط اللعبة' : 'ادخل مع صحابك'}</h1>
          {game && (
            <Card>
              <GameInfo game={game} detail />
            </Card>
          )}
          {game && <GameOptionsForm who={game.game_type === 'who_am_i'} count={game.questions} options={options} onChange={setOptions} disabled={busy} />}
          <Card className="flex flex-col gap-5">
            {mode === 'join' && (
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-ink-soft">كود الأوضة</span>
                <Input
                  value={cleanCode}
                  onChange={(e) => setCode(e.target.value)}
                  dir="ltr"
                  autoCapitalize="characters"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ABC234"
                  className="num text-center text-2xl font-bold tracking-[0.3em]"
                />
              </label>
            )}

            <div className="flex items-center gap-3">
              <PlayerAvatar avatar={profile.avatar} seed={profile.id} />
              <div className="min-w-0 flex-1"><p className="text-xs text-ink-soft">هتلعب باسم</p><p className="truncate font-bold">{profile.display_name}</p></div>
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-error/10 px-3 py-2 text-sm text-ink">
                {error}
              </p>
            )}
          </Card>
        </>
      )}
    </Screen>
  )
}
