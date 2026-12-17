import { useState } from 'react'
import { Brand } from '@/components/Brand'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { ProfileGate } from '@/components/ProfileGate'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import type { PlayerProfile } from '@/lib/identity'

/** An invite keeps the original room code throughout one-time profile setup. */
export function JoinRoom({ code, onJoined }: { code: string; onJoined: () => void }) {
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState<string | null>(null)
  return <ProfileGate invite onFirstSaved={() => {
    setJoining(true)
    void api.joinRoom(code).then(onJoined, err => {
      setJoinError(errorMessage(err))
      setJoining(false)
    })
  }}>
    {profile => <JoinConfirmation code={code} profile={profile} onJoined={onJoined} joining={joining} joinError={joinError}/>}
  </ProfileGate>
}

function JoinConfirmation({code, profile, onJoined, joining, joinError}: {
  code: string; profile: PlayerProfile; onJoined: () => void; joining: boolean; joinError: string | null
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function join() {
    setBusy(true); setError(null)
    try { await api.joinRoom(code); onJoined() }
    catch (err) { setError(errorMessage(err)); setBusy(false) }
  }
  return <Screen brand="setup" footer={<Button block onClick={join} disabled={busy || joining}>{busy || joining ? 'لحظة…' : 'ادخل الأوضة'}</Button>}>
    <header className="pt-2"><Brand compact /></header>
    <h1 className="text-2xl font-bold">ادخل مع صحابك</h1>
    <p className="text-ink-soft">كود الأوضة <span className="num font-bold text-ink">{code}</span></p>
    <Card className="flex items-center gap-3">
      <PlayerAvatar avatar={profile.avatar} seed={profile.id} size="lg"/>
      <div className="min-w-0"><p className="text-xs text-ink-soft">هتلعب باسم</p><p className="truncate text-lg font-bold">{profile.display_name}</p></div>
    </Card>
    {(error || joinError) && <p role="alert" className="rounded-xl bg-error/10 p-3 text-sm">{error || joinError}</p>}
  </Screen>
}
