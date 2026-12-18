import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { useKeyboardInset } from '@/hooks/useKeyboardInset'
import { cn } from '@/lib/cn'

/** Mobile-first page shell with safe areas and a pinned bottom action area. */
export function Screen({
  brand,
  children,
  footer,
  className,
  screenKey,
}: {
  brand?: 'home' | 'profile' | 'question' | 'scores' | 'library' | 'setup' | 'lobby' | 'wager' | 'review' | 'final'
  children: ReactNode
  footer?: ReactNode
  className?: string
  screenKey?: string
}) {
  useKeyboardInset()
  return (
    <motion.main
      data-eshta={brand ?? 'default'}
      key={screenKey}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: 'easeOut' }}
      className="mx-auto flex min-h-[calc(100dvh-var(--host-bar,0px))] w-full max-w-md flex-col px-4 pt-[max(env(safe-area-inset-top),1rem)]"
    >
      <div className={cn('flex flex-1 flex-col gap-4 pb-4', className)}>{children}</div>
      {footer && (
        <div style={{ bottom: 'var(--kb-inset, 0px)' }} className="sticky -mx-4 bg-bg px-4 pt-6 pb-[max(env(safe-area-inset-bottom),1rem)]">
          {footer}
        </div>
      )}
    </motion.main>
  )
}
