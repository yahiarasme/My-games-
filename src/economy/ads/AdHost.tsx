import { useEffect, useRef, useState } from 'react'
import { CirclePlay, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { digits } from '../ui/digits'
import { dismissAd, startAd, useAds } from './adStore'
import { finishTestAd, TEST_AD_MS } from './providers'

/** The step between asking for an ad and watching it. Lives at the app root so a new match never cuts it off. */
export function AdHost() {
  const { phase, attempt, placement } = useAds(true)
  const dialog = useRef<HTMLDialogElement>(null)
  const testing = phase === 'playing' && attempt?.provider === 'test'
  const open = phase === 'loading' || phase === 'ready' || testing
  useEffect(() => {
    const d = dialog.current
    if (open && d && !d.open) d.showModal()
    if (!open && d?.open) d.close()
  }, [open])
  if (!open) return null
  return (
    <dialog ref={dialog} aria-labelledby="ad-title"
      className="fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-md rounded-t-3xl bg-white text-ink backdrop:bg-ink/60"
      onCancel={e => { e.preventDefault(); if (testing) finishTestAd('dismissed'); else dismissAd() }}>
      {testing ? <TestAd /> : (
        <div className="flex flex-col items-center gap-3 px-4 pt-6 pb-[max(env(safe-area-inset-bottom),1rem)] text-center">
          <CirclePlay size={40} aria-hidden />
          <h2 id="ad-title" className="text-xl font-bold">{phase === 'ready' ? 'الإعلان جاهز' : 'بنجهّز الإعلان…'}</h2>
          <p role="status" className="text-sm leading-6 text-ink-soft">
            {phase === 'ready' && attempt
              ? `اتفرّج عليه للآخر وخد ${digits(attempt.amount)} فكّة${placement === 'double' ? ' زيادة على مكافأتك' : ''}. لو قفلته بدري مش هتتحسب.`
              : 'ثواني ويكون جاهز.'}
          </p>
          <Button block disabled={phase !== 'ready'} onClick={() => void startAd()}>شغّل الإعلان</Button>
          <Button block variant="ghost" size="md" onClick={dismissAd}>مش دلوقتي</Button>
        </div>
      )}
    </dialog>
  )
}

function TestAd() {
  const [left, setLeft] = useState(TEST_AD_MS / 1000)
  useEffect(() => {
    const ends = Date.now() + TEST_AD_MS
    const t = window.setInterval(() => {
      const s = Math.ceil((ends - Date.now()) / 1000)
      setLeft(Math.max(s, 0))
      if (s <= 0) finishTestAd('viewed')
    }, 250)
    return () => window.clearInterval(t)
  }, [])
  return (
    <div className="flex min-h-80 flex-col bg-ink p-4 text-white">
      <Button aria-label="اقفل الإعلان" size="icon" variant="dark" className="self-start" onClick={() => finishTestAd('dismissed')}><X /></Button>
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <h2 id="ad-title" className="text-xl font-bold">إعلان تجريبي</h2>
        <p className="text-sm">مش إعلان حقيقي. فاضل <bdi>{digits(left)}</bdi> ثواني.</p>
      </div>
    </div>
  )
}
