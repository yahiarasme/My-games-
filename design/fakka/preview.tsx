import { useRef, useState } from 'react'
import { Wallet } from '@/economy/ui/Wallet'
import { Reward } from '@/economy/ui/Reward'
import { ShopPrototype } from './ShopPrototype'
import '@/index.css'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'motion/react'
import { LobbyPreview } from './Balance'
const query = new URLSearchParams(location.search)
const initial = Number(query.get('balance') ?? 75)
export function Demo() {
  const [page, go] = useState(query.get('page') || 'home')
  const [amount, setAmount] = useState(initial)
  const [receipt, setReceipt] = useState(query.get('receipt') || query.get('state') || 'first')
  const profile = page === 'profile'
  const dialog = useRef<HTMLDialogElement>(null)
  if (page === 'shop' || page === 'inventory')
    return <ShopPrototype balance={Number(query.get('balance') ?? 100)} start={page} />
  return (
    <>
      <Wallet
        dialog={dialog}
        amount={amount}
        guest={query.get('guest') !== 'no'}
        scenario={query.get('state') || ''}
      />
      {page === 'result' ? (
        <Reward scenario={query.get('state') || 'first'} balance={amount} receipt={receipt} done={next => { setAmount(next); go('home') }} />
      ) : (
        <LobbyPreview
          name={query.get('name') || 'يحيى'}
          amount={amount}
          profile={profile}
          switchPage={() => go(profile ? 'home' : 'profile')}
          open={() => dialog.current?.showModal()}
          play={() => { setReceipt(crypto.randomUUID()); go('result') }}
        />
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(
  <MotionConfig reducedMotion="user">
    <Demo />
  </MotionConfig>,
)
