import { ArrowRight } from 'lucide-react'
import { Screen } from '@/components/Screen'
import { Button } from '@/components/ui/button'
import { RpcShopProvider } from '@/economy/RpcShopProvider'
import { Inventory } from '@/economy/ui/Inventory'
import { ItemSheet } from '@/economy/ui/ItemSheet'
import { ShopAvatarContext } from '@/economy/ui/FrameTile'
import { Shop } from '@/economy/ui/Shop'
import { useShop } from '@/economy/ui/shopStore'
import type { PlayerProfile } from '@/lib/identity'
import { navigate } from '@/lib/router'

/** الكشك and مقتنياتي backed by the server. Hidden unless VITE_FAKKA=on. */
export function ShopPage({ view, profile }: { view: 'shop' | 'inventory'; profile: PlayerProfile }) {
  return (
    <ShopAvatarContext.Provider value={{ avatar: profile.avatar, seed: profile.id }}>
      <RpcShopProvider key={profile.id} start={view}>
        <Inner />
      </RpcShopProvider>
    </ShopAvatarContext.Provider>
  )
}

function Inner() {
  const { view } = useShop()
  return (
    <Screen brand="profile" className="gap-4 pb-8" footer={
      <Button variant="ghost" size="md" block onClick={() => navigate('/')}><ArrowRight size={18} />رجوع للرئيسية</Button>
    }>
      {view === 'shop' ? <Shop /> : <Inventory />}
      <ItemSheet />
    </Screen>
  )
}
