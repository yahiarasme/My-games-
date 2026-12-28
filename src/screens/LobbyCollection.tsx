import { useEffect, useState } from 'react'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { supabase } from '@/lib/supabase'
import type { PlayerView } from '@/lib/types'
import { ShopPage } from './ShopPage'

/** مقتنياتي and الكشك over the room's waiting screen, so changing what you wear never means leaving the room. */
export function LobbyCollection({ me, onClose }: { me: PlayerView; onClose: () => void }) {
  const [isGuest, setIsGuest] = useState(true)
  useEffect(() => {
    let alive = true
    void supabase.auth.getSession().then(({ data }) => { if (alive) setIsGuest(data.session?.user.is_anonymous !== false) })
    return () => { alive = false }
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])
  return (
    <div role="dialog" aria-modal="true" aria-label="مقتنياتي" className="fixed inset-0 z-40 overflow-y-auto bg-bg">
      <ShopPage view="inventory" profile={me} isGuest={isGuest} backToRoom={onClose}
        footer={<Button variant="secondary" size="md" block onClick={onClose}><X size={18} />رجوع للأوضة</Button>} />
    </div>
  )
}
