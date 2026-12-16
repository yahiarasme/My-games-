import { motion } from 'motion/react'
import { useState } from 'react'
import { Brand } from '@/components/Brand'
import { IdentityFields } from '@/components/IdentityFields'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { GAMES } from '@/games/registry'
import { api } from '@/lib/api'
import { cn } from '@/lib/cn'
import { errorMessage } from '@/lib/errors'
import { loadIdentity, saveIdentity } from '@/lib/identity'
import { navigate, roomPath } from '@/lib/router'

export function Home() {
  const [initial] = useState(loadIdentity)
  const [mode, setMode] = useState<'create' | 'join'>('create')
  const [name, setName] = useState(initial.name)
  const [avatar, setAvatar] = useState(initial.avatar)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)
  const canSubmit = name.trim().length > 0 && (mode === 'create' || cleanCode.length === 6)

  const submit = async () => {
    if (!canSubmit || busy) return
    setBusy(true)
    setError(null)
    saveIdentity({ name: name.trim(), avatar })
    try {
      const res =
        mode === 'create'
          ? await api.createRoom(name.trim(), avatar)
          : await api.joinRoom(cleanCode, name.trim(), avatar)
      navigate(roomPath(res.code))
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Screen
      footer={
        <Button block onClick={submit} disabled={!canSubmit || busy}>
          {busy ? 'لحظة…' : mode === 'create' ? 'أنشئ غرفة' : 'انضم للغرفة'}
        </Button>
      }
    >
      <header className="flex flex-col gap-2 pt-4">
        <Brand />
        <p className="text-lg text-ink-soft">ألعاب جماعية سريعة للمّة الأهل والأصحاب.</p>
      </header>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1" aria-label="الألعاب">
        {GAMES.map((g, i) => (
          <motion.div
            key={g.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 * i }}
            className="flex w-40 shrink-0 flex-col gap-1 rounded-3xl p-4"
            style={{ backgroundColor: `color-mix(in oklab, ${g.accent} 22%, white)` }}
          >
            <span className="text-3xl" aria-hidden>
              {g.emoji}
            </span>
            <span className="font-bold">{g.name}</span>
            <span className="text-xs leading-relaxed text-ink-soft">{g.tagline}</span>
            {!g.available && <span className="mt-1 w-fit rounded-full bg-ink/10 px-2 py-0.5 text-xs">قريبًا</span>}
          </motion.div>
        ))}
      </div>

      <Card className="flex flex-col gap-5">
        <div role="tablist" aria-label="طريقة البدء" className="grid grid-cols-2 gap-1 rounded-2xl bg-bg p-1">
          {(
            [
              ['create', 'غرفة جديدة'],
              ['join', 'عندي رمز'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              role="tab"
              aria-selected={mode === id}
              onClick={() => {
                setMode(id)
                setError(null)
              }}
              className={cn(
                'min-h-11 rounded-xl text-sm font-semibold transition',
                mode === id ? 'bg-surface shadow-sm' : 'text-ink-soft',
              )}
            >
              {label}
            </button>
          ))}
        </div>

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
    </Screen>
  )
}
