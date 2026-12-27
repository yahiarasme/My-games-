import { useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { useAds } from '@/economy/ads/adStore'
import { EarnLive } from '@/economy/EarnLive'
import { RpcShopProvider } from '@/economy/RpcShopProvider'
import { WalletTools } from '@/economy/WalletTools'
import { Inventory } from '@/economy/ui/Inventory'
import { ItemSheet } from '@/economy/ui/ItemSheet'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { StickerSheet } from '@/economy/ui/StickerSheet'
import { Shop } from '@/economy/ui/Shop'
import { useShop } from '@/economy/ui/shopStore'
import type { PlayerProfile } from '@/lib/identity'
import { navigate } from '@/lib/router'

/** الكشك and مقتنياتي backed by the server. Hidden unless VITE_FAKKA=on. */
export function ShopPage({ view, profile, isGuest }: { view: 'shop' | 'inventory'; profile: PlayerProfile; isGuest: boolean }) {
  return (
    <ShopAvatarContext.Provider value={{ avatar: profile.avatar, seed: profile.id, name: profile.display_name }}>
      <RpcShopProvider key={profile.id} start={view}>
        <Inner isGuest={isGuest} />
      </RpcShopProvider>
    </ShopAvatarContext.Provider>
  )
}

function Inner({ isGuest }: { isGuest: boolean }) {
  const { view } = useShop()
  const ads = useAds(true)
  // The shutter lifts on every visit, but not when stepping back from مقتنياتي.
  const [greeted, setGreeted] = useState(false)
  return (
    <Screen brand="profile" className="gap-4 pb-8" footer={
      <Button variant="ghost" size="md" block onClick={() => navigate('/')}><ArrowRight size={18} />رجوع للرئيسية</Button>
    }>
      {view === 'shop' ? <Shop greet={!greeted} onGreeted={() => setGreeted(true)} tools={<WalletTools isGuest={isGuest} />} /> : <Inventory />}
      <StickerSheet />
      <ItemSheet earn={{ covered: ads.phase === 'playing', content: <EarnLive /> }} />
    </Screen>
  )
}
