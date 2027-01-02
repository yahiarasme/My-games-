import { motion, useReducedMotion } from 'motion/react'
import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'
import happy from './art/happy.svg'
import { TREATS, type SupportState } from './treats'

const SPOTS = [[6, 7, -18], [74, 9, 16], [40, 3, 6], [4, 34, 14], [78, 36, -14]] as const

/** Shown once per confirmed treat, the next time the player opens the app. */
export function Thanks({ thanks, name, onClose }: { thanks: NonNullable<SupportState['thanks']>; name: string; onClose: () => void }) {
  const reduce = useReducedMotion()
  const ok = useRef<HTMLButtonElement>(null)
  const treat = TREATS[thanks.treat]
  useEffect(() => { ok.current?.focus() }, [])
  const close = () => {
    // If this fails the thank-you simply shows again next time.
    void api.ackSupportThanks(thanks.id).catch(() => {})
    onClose()
  }
  return (
    <motion.div role="dialog" aria-modal="true" aria-labelledby="support-thanks" data-eshta="profile"
      onKeyDown={(e) => { if (e.key === 'Escape') close(); if (e.key === 'Tab') e.preventDefault() }}
      className="fixed inset-0 z-50 overflow-y-auto bg-reward" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="relative mx-auto flex min-h-full max-w-md flex-col items-center px-4 pt-[max(env(safe-area-inset-top),1rem)] pb-[max(env(safe-area-inset-bottom),1rem)]">
        {SPOTS.map(([x, y, r], i) => (
          <motion.img key={x} src={treat.art} alt="" aria-hidden="true" width={56} height={56} className="absolute"
            style={{ insetInlineStart: `${x}%`, top: `${y}%`, rotate: r }}
            initial={reduce ? false : { y: -260, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.09, type: 'spring', stiffness: 170, damping: 13 }} />
        ))}
        <div className="flex flex-1 flex-col items-center justify-center gap-5 pt-16 text-center">
          <motion.img src={happy} alt="" aria-hidden="true" width={230} height={230}
            initial={reduce ? false : { scale: 0.6, y: 40 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 14 }} />
          <h2 id="support-thanks" className="rounded-3xl bg-white p-5 text-xl leading-relaxed font-bold shadow-[0_4px_0_var(--color-ink)] ring-3 ring-ink">
            {treat.thanks}<br />تسلم إيدك يا {name}
          </h2>
        </div>
        <Button ref={ok} variant="dark" block className="mt-8" onClick={close}>بالهنا والشفا</Button>
      </div>
    </motion.div>
  )
}
