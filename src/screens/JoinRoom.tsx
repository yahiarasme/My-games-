import { useState } from 'react'
import { Brand } from '@/components/Brand'
import { IdentityFields } from '@/components/IdentityFields'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { loadIdentity, saveIdentity } from '@/lib/identity'

/** Shown when someone opens a room link (or QR) before joining. */
export function JoinRoom({ code, onJoined }: { code: string; onJoined: () => void }) {
  const [initial] = useState(loadIdentity)
  const [name, setName] = useState(initial.name)
  const [avatar, setAvatar] = useState(initial.avatar)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const join = async () => {
    if (!name.trim() || busy) return
    setBusy(true)
    setError(null)
    saveIdentity({ name: name.trim(), avatar })
    try {
      await api.joinRoom(code, name.trim(), avatar)
      onJoined()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <Screen
      footer={
        <Button block onClick={join} disabled={!name.trim() || busy}>
          {busy ? 'لحظة…' : 'ادخل الغرفة'}
        </Button>
      }
    >
      <header className="flex items-center justify-between pt-2">
        <Brand compact />
      </header>
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">انضم للعبة</h1>
        <p className="text-ink-soft">
          رمز الغرفة <span className="num font-bold text-ink">{code}</span>
        </p>
      </div>
      <Card>
        <IdentityFields name={name} avatar={avatar} onName={setName} onAvatar={setAvatar} autoFocus={!initial.name} />
      </Card>
      {error && (
        <p role="alert" className="rounded-xl bg-error/10 px-3 py-2 text-sm">
          {error}
        </p>
      )}
    </Screen>
  )
}
