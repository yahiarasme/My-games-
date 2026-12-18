import { useEffect, useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { clearOAuthDraft, type PlayerProfile } from '@/lib/identity'
import { supabase } from '@/lib/supabase'
import { Profile } from '@/screens/Profile'

/** Gate only entry points, never a reconnecting in-progress room. */
export function ProfileGate({ children, edit = false, invite = false, onEditSaved, onFirstSaved }: {
  children: (profile: PlayerProfile, session: { isGuest: boolean }) => ReactNode
  edit?: boolean
  invite?: boolean
  onEditSaved?: () => void
  onFirstSaved?: () => void
}) {
  const [profile, setProfile] = useState<PlayerProfile | null>(null)
  const [isGuest, setIsGuest] = useState(true)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const p = await api.profile()
        const { data, error: sessionError } = await supabase.auth.getSession()
        if (sessionError || !data.session) throw sessionError ?? new Error('not_authenticated')
        if (!alive) return
        if (p && p.id !== data.session.user.id) throw new Error('not_authenticated')
        if (p) clearOAuthDraft()
        setProfile(p)
        setIsGuest(data.session.user.is_anonymous === true)
        setStatus('ready')
      } catch (e) {
        if (alive) { setError(errorMessage(e)); setStatus('error') }
      }
    }
    void load()
    return () => { alive = false }
  }, [attempt])

  function retry() { setStatus('loading'); setAttempt(a => a + 1) }

  if (status === 'loading') return <div className="grid min-h-dvh place-items-center" role="status"><Loader2 className="size-8 animate-spin text-ink-soft" aria-label="بنحمّل"/></div>
  if (status === 'error') return <Screen><p role="alert" className="mt-16 text-center">{error}</p><Button onClick={retry}>حاول مرة تانية</Button></Screen>
  if (edit || !profile) return <Profile profile={profile} isGuest={isGuest} invite={invite} onSignedOut={() => { setProfile(null); retry() }} onSaved={p => {
    const first = !profile
    setProfile(p)
    if (edit) onEditSaved?.()
    else if (first) onFirstSaved?.()
  }}/>
  return children(profile, { isGuest })
}
