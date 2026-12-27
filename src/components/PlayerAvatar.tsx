import { motion } from 'motion/react'
import { Character } from './Character'
import { isEgyptianAvatar } from '@/lib/identity'
import { cn } from '@/lib/cn'

const TINTS = ['#FFE3D3', '#E7DEFA', '#D8F0FA', '#DDF2E6', '#FCEFC9', '#FBDADA']

function tintFor(seed: string) {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return TINTS[h % TINTS.length]
}

export function PlayerAvatar({
  avatar,
  seed,
  size = 'md',
  online,
  pop = false,
  celebrate = false,
  className,
}: {
  avatar: string
  seed: string
  size?: 'sm' | 'row' | 'md' | 'lg' | 'xl' | '2xl'
  online?: boolean
  pop?: boolean
  celebrate?: boolean
  className?: string
}) {
  const dims = { sm: 'size-9 text-lg', row: 'size-11 text-xl', md: 'size-12 text-2xl', lg: 'size-16 text-3xl', xl: 'size-20 text-4xl', '2xl': 'size-32 text-6xl' }[size]
  return (
    <motion.span
      initial={pop ? { scale: 0.4, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 22 }}
      className={cn('relative inline-grid shrink-0 place-items-center rounded-full', dims, className)}
      style={{ backgroundColor: tintFor(seed) }}
      aria-hidden="true"
    >
      {isEgyptianAvatar(avatar) ? <Character id={avatar} play={celebrate} className="p-0.5" /> : <span className="leading-none">{avatar}</span>}
      {online !== undefined && (
        <span
          className={cn(
            'absolute -bottom-0.5 -start-0.5 size-3.5 rounded-full ring-2 ring-surface',
            online ? 'bg-success' : 'bg-ink-soft/40',
          )}
        />
      )}
    </motion.span>
  )
}
