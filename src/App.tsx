import { MotionConfig } from 'motion/react'
import { lazy, Suspense } from 'react'
import { Screen } from '@/components/Screen'
import { Card } from '@/components/ui/card'
import { ProfileGate } from '@/components/ProfileGate'
import { navigate, useRoute } from '@/lib/router'
import { isConfigured } from '@/lib/supabase'
import { Home } from '@/screens/Home'
import { RoomPage } from '@/screens/RoomPage'

// Admin code is loaded only when someone opens /admin, so players never download it.
const AdminApp = lazy(() => import('@/admin/AdminApp'))

export default function App() {
  const route = useRoute()

  return (
    // Respects the OS "reduce motion" setting for every animation.
    <MotionConfig reducedMotion="user">
      {!isConfigured ? (
        <Screen>
          <Card className="mt-16 flex flex-col gap-2 text-center">
            <p className="text-lg font-bold">التطبيق غير مربوط بقاعدة البيانات بعد</p>
            <p className="text-sm text-ink-soft" dir="ltr">
              Copy .env.example to .env.local and add your Supabase URL and anon key.
            </p>
          </Card>
        </Screen>
      ) : route.name === 'admin' ? (
        <Suspense fallback={<p className="grid min-h-dvh place-items-center text-ink-soft">جارٍ التحميل…</p>}>
          <AdminApp />
        </Suspense>
      ) : route.name === 'room' ? (
        <RoomPage key={route.code} code={route.code} />
      ) : (
        <ProfileGate key={route.name} edit={route.name === 'profile'} onEditSaved={() => navigate('/')}>
          {profile => <Home mode={route.name === 'profile' ? 'home' : route.name} profile={profile}/>}
        </ProfileGate>
      )}
    </MotionConfig>
  )
}
