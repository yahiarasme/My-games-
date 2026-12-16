import { AnimatePresence, motion } from 'motion/react'
import { WifiOff, RefreshCw } from 'lucide-react'
import type { Connection } from '@/hooks/useRoom'

export function ConnectionBanner({ connection }: { connection: Connection }) {
  const show = connection === 'reconnecting' || connection === 'offline'
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center pt-[max(env(safe-area-inset-top),0.5rem)]">
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-medium text-white shadow-lg"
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
