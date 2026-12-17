import { ArrowLeft, ArrowRight, Crown, Ticket } from 'lucide-react'
import { GameInfo, GameLibrary } from '@/components/GameLibrary'
import { GameOptionsForm } from '@/components/GameOptionsForm'
import type { GameOptions, LibraryGame } from '@/lib/types'
import { useState } from 'react'
import { Brand } from '@/components/Brand'
import { IdentityFields } from '@/components/IdentityFields'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { loadIdentity, saveIdentity } from '@/lib/identity'
import { navigate, roomPath } from '@/lib/router'

export function Home({ mode }: { mode: 'home' | 'host' | 'join' }) {
  const [initial] = useState(loadIdentity)
  const [game, setGame] = useState<LibraryGame | null>(null)
  const [options, setOptions] = useState<GameOptions>({ rounds: 5, seconds: 30, difficulties: [] })
  const [name, setName] = useState(initial.name)
  const [avatar, setAvatar] = useState(initial.avatar)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cleanCode = code
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6)
  const canSubmit = name.trim().length > 0 && (game !== null || cleanCode.length === 6)

  const submit = async () => {
    if (!canSubmit || busy) return
    setBusy(true)
    setError(null)
    saveIdentity({ name: name.trim(), avatar })
    try {
      const res = game
        ? await api.createRoom(game.id, name.trim(), avatar, options)
        : await api.joinRoom(cleanCode, name.trim(), avatar)
      navigate(roomPath(res.code))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  if (mode === 'home')
    return (
      <Screen>
        <header className="pt-6">
          <Brand />
        </header>
        <div className="my-auto flex flex-col gap-4 pb-16">
          <h1 className="text-3xl font-bold">كيف تحب تبدأ؟</h1>
          <p className="mb-3 text-ink-soft">اجمع أصحابك والعبوا من جوالاتكم.</p>
          {(
            [
              ['/host', 'استضف لعبة', 'اختر اللعبة وشارك رمز الغرفة', Crown, 'bg-primary'],
              ['/join', 'انضم لغرفة', 'أدخل الرمز اللي أرسله لك المضيف', Ticket, 'bg-purple/20'],
            ] as const
          ).map(([path, title, hint, Icon, color]) => (
            <button
              key={path}
              onClick={() => navigate(path)}
              aria-label={title}
              className={
                'flex min-h-36 items-center gap-4 rounded-[2rem] p-5 text-start transition active:scale-[.98] ' + color
              }
            >
              <span className="grid size-14 shrink-0 -rotate-6 place-items-center rounded-2xl bg-surface">
                <Icon size={30} />
              </span>
              <span className="flex-1">
                <strong className="block text-xl">{title}</strong>
                <span className="mt-2 block text-sm leading-relaxed">{hint}</span>
              </span>
              <ArrowLeft size={22} />
            </button>
          ))}
        </div>
        <footer className="flex flex-wrap justify-center gap-x-5 gap-y-2 pb-3 text-xs text-ink-soft">
          <a className="underline underline-offset-4" href={`${import.meta.env.BASE_URL}privacy/`}>سياسة الخصوصية / Privacy</a>
          <a className="underline underline-offset-4" href={`${import.meta.env.BASE_URL}terms/`}>شروط الاستخدام / Terms</a>
        </footer>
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
      footer={
        browsing ? undefined : (
          <Button block onClick={submit} disabled={!canSubmit || busy}>
            {busy ? 'لحظة…' : game ? 'أنشئ غرفة' : 'انضم للغرفة'}
          </Button>
        )
      }
    >
      {back}
      {mode === 'host' && (
        <div className={browsing ? 'flex flex-col gap-4' : 'hidden'}>
          <h1 className="text-2xl font-bold">اختر لعبة</h1>
          <GameLibrary
            load={api.library}
            render={(item) => (
              <button
                key={item.id}
                aria-label={item.name}
                className="min-w-0 rounded-3xl bg-surface p-4 ring-1 ring-line transition hover:ring-ink"
                onClick={() => {
                  setGame(item)
                  setOptions({ rounds: Math.min(item.questions, 5), seconds: 30, difficulties: [] })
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
          <h1 className="text-2xl font-bold">{game ? 'استضف اللعبة' : 'انضم لغرفة'}</h1>
          {game && (
            <Card>
              <GameInfo game={game} detail />
            </Card>
          )}
          {game && <GameOptionsForm count={game.questions} options={options} onChange={setOptions} disabled={busy} />}
          <Card className="flex flex-col gap-5">
            {mode === 'join' && (
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-ink-soft">رمز الغرفة</span>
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

            <IdentityFields name={name} avatar={avatar} onName={setName} onAvatar={setAvatar} />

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
