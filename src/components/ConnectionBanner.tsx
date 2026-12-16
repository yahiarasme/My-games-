import { AnimatePresence, motion } from 'motion/react'
import { WifiOff, RefreshCw } from 'lucide-react'
import type { Connection } from '@/hooks/useRoom'

export function ConnectionBanner({ connection }: { connection: Connection }) {
  const show = connection === 'reconnecting' || connection === 'offline'
  return (
    // In the page flow (sticky), so it pushes the header down instead of covering the timer.
    <div aria-live="polite" className="sticky top-0 z-50">
      <AnimatePresence initial={false}>
        {show && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center justify-center gap-2 overflow-hidden bg-ink px-4 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 text-sm font-medium text-white"
          >
            {connection === 'offline' ? (
              <>
                <WifiOff className="size-4" aria-hidden /> لا يوجد اتصال بالإنترنت، إجاباتك محفوظة على جهازك
              </>
            ) : (
              <>
                <RefreshCw className="size-4 animate-spin motion-reduce:animate-none" aria-hidden /> جارٍ إعادة الاتصال…
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
