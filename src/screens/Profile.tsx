import { LegalFooter } from '@/components/LegalFooter'
import { useState } from 'react'
import { ArrowRight, Check, LogOut, Trash2 } from 'lucide-react'
import { Brand } from '@/components/Brand'
import { IdentityFields } from '@/components/IdentityFields'
import { PlayerAvatar } from '@/components/PlayerAvatar'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { api } from '@/lib/api'
import { errorMessage } from '@/lib/errors'
import { clearOAuthDraft, isEgyptianAvatar, loadIdentity, readOAuthDraft, rememberOAuthDraft, type PlayerProfile } from '@/lib/identity'
import { navigate } from '@/lib/router'
import { authenticateGoogle, oauthCallbackError, supabase } from '@/lib/supabase'

export function Profile({ profile, isGuest, onSaved, onSignedOut, invite = false }: {
  profile: PlayerProfile | null
  isGuest: boolean
  onSaved: (p: PlayerProfile) => void
  onSignedOut: () => void
  invite?: boolean
}) {
  const [initial] = useState(() => profile
    ? { name: profile.display_name, avatar: isEgyptianAvatar(profile.avatar) ? profile.avatar : 'cream' }
    : readOAuthDraft() ?? (isGuest ? loadIdentity() : { name: '', avatar: 'cream' }))
  const [name, setName] = useState(initial.name)
  const [{ avatar, beat }, setSelection] = useState({ avatar: initial.avatar, beat: 0 })
  function selectAvatar(next: string) {
    setSelection(previous => ({ avatar: next, beat: previous.beat + 1 }))
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(oauthCallbackError
    ? 'الدخول مكمّلش بحساب Google. لو الإيميل ده عندك حساب بيه بالفعل، اضغط «عندي حساب بالفعل». بياناتك لسه موجودة.' : null)

  async function save() {
    if (!name.trim() || busy) return
    setBusy(true); setError(null)
    try { const saved = await api.saveProfile(name.trim(), avatar); clearOAuthDraft(); onSaved(saved) }
    catch (e) { setError(errorMessage(e)); setBusy(false) }
  }

  async function google(signInInstead = false) {
    if (busy) return
    setBusy(true); setError(null)
    try {
      if (!profile) rememberOAuthDraft({ name, avatar })
      // Existing profiles must be linked in place. Save the current edits first.
      if (profile && (name.trim() !== profile.display_name || avatar !== profile.avatar)) {
        await api.saveProfile(name.trim(), avatar)
      }
      // Linking a guest fails when the Google email already belongs to another account
      // (e.g. the admin's), so "sign in instead" switches to that account without linking.
      await authenticateGoogle(!!profile && !signInInstead)
    }
    catch {
      setError(profile
        ? 'معرفناش نربط حساب Google. لو الحساب مرتبط بلاعب تاني، استخدم «عندي حساب بالفعل». بياناتك محفوظة.'
        : 'معرفناش ندخّلك بحساب Google. تقدر تكمل كضيف.')
      setBusy(false)
    }
  }

  const [confirmDelete, setConfirmDelete] = useState(false)
  async function deleteAccount() {
    if (busy) return
    setBusy(true); setError(null)
    try {
      await api.deleteMyAccount()
      await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined)
      clearOAuthDraft()
      onSignedOut()
    } catch (e) { setError(errorMessage(e)); setBusy(false); setConfirmDelete(false) }
  }

  async function signOut() {
    if (busy) return
    setBusy(true); setError(null)
    try {
      const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' })
      if (signOutError) throw signOutError
      clearOAuthDraft()
      onSignedOut()
    } catch (e) { setError(errorMessage(e)); setBusy(false) }
  }

  return <Screen brand="profile" footer={<Button block disabled={!name.trim() || busy} onClick={save}>
    {busy ? 'لحظة…' : profile ? 'احفظ التغييرات' : invite ? 'احفظ وادخل اللعبة' : 'يلا نلعب'}
  </Button>}>
    <header className="flex items-center justify-between pt-2">
      {profile ? <Button variant="ghost" size="sm" disabled={busy} onClick={() => navigate('/profile')}><ArrowRight size={18}/> رجوع</Button> : <Brand compact />}
      {profile && <Brand compact />}
    </header>
    <div className="flex flex-col items-center gap-1 text-center">
      <PlayerAvatar key={beat} celebrate={beat > 0} avatar={avatar} seed={avatar} size="xl" className="portrait size-20" />
      <h1 className="text-2xl font-bold">{profile ? 'تعديل البروفايل' : 'نورت قِشطة!'}</h1>
      <p className="text-sm text-ink-soft">{profile ? 'اسمك وشخصيتك وحسابك.' : 'اختار اسمك وشخصيتك مرة واحدة، وهنفتكرهم كل مرة تلعب.'}</p>
    </div>
    <Card className="p-4">
      <fieldset disabled={busy}><IdentityFields name={name} avatar={avatar} onName={setName} onAvatar={selectAvatar} /></fieldset>
    </Card>
    {error && <p role="alert" className="rounded-xl bg-error/10 p-3 text-sm">{error}</p>}
    {isGuest ? <Card className="flex flex-col gap-3">
      {profile && <div><h2 className="font-bold">حساب ضيف</h2><p className="mt-1 text-sm text-ink-soft">اربط حسابك عشان تحتفظ بشخصيتك ونتايجك على أي جهاز.</p></div>}
      <Button block variant="secondary" onClick={() => void google()} disabled={busy || (!!profile && !name.trim())}>
        <img src={`${import.meta.env.BASE_URL}google-logo.png`} alt="" className="size-5 shrink-0 object-contain" />
        {profile ? (name.trim() !== profile.display_name || avatar !== profile.avatar ? 'احفظ واربط Google' : 'اربط حساب Google') : 'دخول بـ Google'}
      </Button>
      {profile && <Button block variant="ghost" onClick={() => void google(true)} disabled={busy}>عندي حساب بالفعل؟ سجّل دخول بـ Google</Button>}
      {!profile && <p className="text-center text-xs text-ink-soft">اختياري — تقدر تلعب من غير تسجيل.</p>}
    </Card> : <Card className="flex flex-col gap-2">
      <p className="flex items-center gap-2 text-sm font-semibold"><Check className="text-success" size={18}/> حساب مسجّل</p>
      <Button variant="ghost" disabled={busy} onClick={signOut}><LogOut size={18}/> تسجيل الخروج</Button>
      {confirmDelete ? <div className="flex flex-col gap-2 rounded-xl bg-error/10 p-3">
        <p className="text-sm font-semibold">متأكد؟ الحساب ده هيتمسح نهائي بالفكّة والمشتريات والنتايج. وبعدها تقدر تربط حساب Google ده بأي حساب تاني.</p>
        <Button block variant="secondary" disabled={busy} onClick={() => void deleteAccount()}><Trash2 size={18}/> {busy ? 'لحظة…' : 'أيوه، امسح الحساب'}</Button>
        <Button block variant="ghost" disabled={busy} onClick={() => setConfirmDelete(false)}>لأ، خليه</Button>
      </div> : <>
        <Button variant="ghost" disabled={busy} onClick={() => setConfirmDelete(true)}><Trash2 size={18}/> مسح الحساب</Button>
        <p className="text-xs text-ink-soft">ربطت Google بحساب غلط؟ امسحه من هنا، وبعدها اربط Google بالحساب الصح.</p>
      </>}
    </Card>}
    <LegalFooter />
  </Screen>
}
