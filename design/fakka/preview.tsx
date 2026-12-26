import '@/index.css'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { LobbyPreview } from './Balance'
const query = new URLSearchParams(location.search)
const go = (page: string) => {
  query.set('page', page)
  location.search = query.toString()
}
const profile = query.get('page') === 'profile'
const amount = Number(query.get('balance') ?? 75)
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <LobbyPreview
      name={query.get('name') || 'يحيى'}
      amount={amount}
      profile={profile}
      switchPage={() => go(profile ? 'home' : 'profile')}
      open={() => alert('رصيدك ' + amount + ' فكّة')}
      play={() => go('home')}
    />
  </MotionConfig>,
)
