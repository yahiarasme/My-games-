import type { Session } from '@supabase/supabase-js'
import { LogOut } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/lib/cn'
import { navigate } from '@/lib/router'
import { adminApi, adminSupabase } from './adminApi'
import { ImportExport } from './ImportExport'
import { OverviewScreen } from './OverviewScreen'
import { Games } from './Games'
import { FakkaHealthBanner } from './FakkaHealth'
import { Catalog } from './Catalog'
import { GiftsView } from './Gifts'
import { SupportView } from './Support'
import { ShopStatsView } from './ShopStats'
import { ClientErrorsView } from './ClientErrors'
import { Packs } from './Packs'
import { Questions } from './Questions'
import type { QuestionFilters } from './types'
import { Banner, Field, TextInput } from './ui'

export type Tab = 'games' | 'overview' | 'questions' | 'packs' | 'shop' | 'shopstats' | 'gifts' | 'support' | 'errors' | 'import'

const TABS: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'نظرة عامة' },
  { id: 'games', label: 'الألعاب' },
  { id: 'questions', label: 'الأسئلة' },
  { id: 'packs', label: 'الحزم' },
  { id: 'shop', label: 'الكشك' },
  { id: 'shopstats', label: 'إحصائيات الكشك' },
  { id: 'gifts', label: 'هدايا الفكّة' },
  { id: 'support', label: 'العزومات' },
  { id: 'errors', label: 'أخطاء اللاعبين' },
  { id: 'import', label: 'استيراد وتصدير' },
]

const readTab = (): Tab => {
  const h = window.location.hash.replace('#', '') as Tab
  return TABS.some((t) => t.id === h) ? h : 'overview'
}

export default function AdminApp() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [admin, setAdmin] = useState<{ is_admin: boolean; email: string | null } | null>(null)

  useEffect(() => {
    void adminSupabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = adminSupabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!session) {
      setAdmin(null)
      return
    }
    adminApi
      .whoami()
      .then(setAdmin)
      .catch(() => setAdmin({ is_admin: false, email: session.user.email ?? null }))
  }, [session])

  if (session === undefined || (session && !admin)) {
    return <p className="grid min-h-dvh place-items-center text-ink-soft">جارٍ التحميل…</p>
  }
  if (!session) return <Login />
  if (!admin?.is_admin) {
    return (
      <Shell>
        <Card className="mx-auto mt-16 flex max-w-md flex-col items-center gap-4 text-center">
          <p className="text-lg font-bold">هذا الحساب ليس مشرفًا</p>
          <p className="text-sm text-ink-soft" dir="ltr">
            {admin?.email}
          </p>
          <Button variant="secondary" size="md" onClick={() => void adminApi.signOut()}>
            تسجيل الخروج
          </Button>
        </Card>
      </Shell>
    )
  }
  return <Dashboard email={admin.email} />
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="admin-shell mx-auto min-h-dvh w-full max-w-6xl px-4 pb-16">{children}</div>
}

function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await adminApi.signIn(email.trim(), password)
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Shell>
      <form onSubmit={submit} className="mx-auto mt-16 flex max-w-sm flex-col gap-5">
        <div className="flex items-center gap-2">
          <img src={`${import.meta.env.BASE_URL}brand/eshta.png`} alt="" className="w-24" />
          <div>
            <h1 className="text-2xl font-bold">لوحة الإدارة</h1>
            <p className="text-sm text-ink-soft">قِشطة</p>
          </div>
        </div>
        <Card className="flex flex-col gap-4">
          <Field label="البريد الإلكتروني">
            <TextInput type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <Field label="كلمة المرور">
            <TextInput
              type="password"
              dir="ltr"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </Field>
          {error && <Banner tone="error">{error}</Banner>}
          <Button type="submit" size="md" disabled={busy || !email || !password}>
            {busy ? 'لحظة…' : 'دخول'}
          </Button>
        </Card>
        <button type="button" className="text-sm text-ink-soft underline" onClick={() => navigate('/')}>
          الرجوع للعبة
        </button>
      </form>
    </Shell>
  )
}

function Dashboard({ email }: { email: string | null }) {
  const [tab, setTabState] = useState<Tab>(readTab)
  const [questionFilters, setQuestionFilters] = useState<QuestionFilters>({})
  const [startNew, setStartNew] = useState(false)

  useEffect(() => {
    const onHash = () => setTabState(readTab())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const setTab = useCallback((t: Tab) => {
    window.location.hash = t
    setTabState(t)
  }, [])

  const openQuestions = useCallback(
    (filters: QuestionFilters, create = false) => {
      setQuestionFilters(filters)
      setStartNew(create)
      setTab('questions')
    },
    [setTab],
  )

  return (
    <Shell>
      <header className="sticky top-0 z-20 -mx-4 flex flex-col gap-3 bg-bg px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <img src={`${import.meta.env.BASE_URL}brand/eshta.png`} alt="" className="w-16" />
            <span className="text-lg font-bold">لوحة الإدارة</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-ink-soft sm:inline" dir="ltr">
              {email}
            </span>
            <Button variant="ghost" size="sm" onClick={() => void adminApi.signOut()} aria-label="تسجيل الخروج">
              <LogOut className="size-4" aria-hidden /> خروج
            </Button>
          </div>
        </div>
        <nav className="-mx-4 flex gap-1 overflow-x-auto px-4" aria-label="أقسام لوحة الإدارة">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? 'page' : undefined}
              className={cn(
                'min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold transition',
                tab === t.id ? 'bg-ink text-white' : 'text-ink-soft hover:bg-surface',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      <FakkaHealthBanner />
      <main className="pt-2">
        {tab === 'overview' && <OverviewScreen onOpen={openQuestions} onImport={() => setTab('import')} />}
        {tab === 'questions' && (
          <Questions
            key={JSON.stringify(questionFilters)}
            initialFilters={questionFilters}
            startNew={startNew}
            onStartConsumed={() => setStartNew(false)}
          />
        )}
        {tab === 'games' && <Games onOpen={openQuestions} />}
        {tab === 'packs' && <Packs onOpen={(pack_id) => openQuestions({ pack_id })} />}
        {tab === 'shop' && <Catalog />}
        {tab === 'shopstats' && <ShopStatsView />}
        {tab === 'gifts' && <GiftsView />}
        {tab === 'support' && <SupportView />}
        {tab === 'errors' && <ClientErrorsView />}
        {tab === 'import' && <ImportExport onDone={() => openQuestions({})} />}
      </main>
    </Shell>
  )
}
