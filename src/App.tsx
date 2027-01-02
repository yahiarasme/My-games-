import { MotionConfig } from 'motion/react'
import { lazy, Suspense } from 'react'
import { Screen } from '@/components/Screen'
import { Card } from '@/components/ui/card'
import { ProfileGate } from '@/components/ProfileGate'
import { navigate, useRoute } from '@/lib/router'
import { isConfigured } from '@/lib/supabase'
import { Home } from '@/screens/Home'
import { ProfileHub } from '@/screens/ProfileHub'
import { RoomPage } from '@/screens/RoomPage'
import { AdHost } from '@/economy/ads/AdHost'
import { FAKKA_ON } from '@/economy/fakka'

// Admin code is loaded only when someone opens /admin, so players never download it.
const AdminApp = lazy(() => import('@/admin/AdminApp'))
// The shop, its frame art and the sticker sheet are fetched when someone opens الكشك, not on every visit.
const ShopPage = lazy(() => import('@/screens/ShopPage').then((m) => ({ default: m.ShopPage })))
const SupportPage = lazy(() => import('@/support/SupportPage').then((m) => ({ default: m.SupportPage })))

export default function App() {
  const route = useRoute()

  return (
    // Respects the OS "reduce motion" setting for every animation.
    <MotionConfig reducedMotion="user">
      {!isConfigured ? (
        <Screen>
          <Card className="mt-16 flex flex-col gap-2 text-center">
            <p className="text-lg font-bold">اللعبة لسه مش متوصّلة بقاعدة البيانات</p>
            <p className="text-sm text-ink-soft" dir="ltr">
              Copy .env.example to .env.local and add your Supabase URL and anon key.
            </p>
          </Card>
        </Screen>
      ) : route.name === 'admin' ? (
        <Suspense fallback={<p className="grid min-h-dvh place-items-center text-ink-soft">بنحمّل…</p>}>
          <AdminApp />
        </Suspense>
      ) : route.name === 'room' ? (
        <RoomPage key={route.code} code={route.code} />
      ) : (
        <ProfileGate key={route.name} edit={route.name === 'profile-edit'} onEditSaved={() => navigate('/profile')}>
          {(profile, { isGuest }) => route.name === 'profile' || route.name === 'profile-games' || route.name === 'profile-edit'
            ? <ProfileHub details={route.name === 'profile-games'} profile={profile} isGuest={isGuest}/>
            : route.name === 'support'
            ? <Suspense fallback={<p className="grid min-h-dvh place-items-center text-ink-soft">بنحمّل…</p>}><SupportPage name={profile.display_name}/></Suspense>
            : (route.name === 'shop' || route.name === 'inventory') && FAKKA_ON
              ? <Suspense fallback={<p className="grid min-h-dvh place-items-center text-ink-soft">بنحمّل…</p>}><ShopPage view={route.name} profile={profile} isGuest={isGuest}/></Suspense>
              : <Home mode={route.name === 'shop' || route.name === 'inventory' ? 'home' : route.name} profile={profile}/>}
        </ProfileGate>
      )}
      {isConfigured && FAKKA_ON && route.name !== 'admin' && <AdHost />}
    </MotionConfig>
  )
}
