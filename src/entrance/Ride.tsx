import { useLayoutEffect, useRef } from 'react'
import { AvatarFrame } from '@/components/AvatarFrame'
import { TitleTag } from '@/components/TitleTag'
import { avatarUrl } from '@/lib/identity'
import type { PlayerView } from '@/lib/types'
import { animateRide } from './animate'
import stage from './stage.svg?raw'
import './ride.css'

type Rider = Pick<PlayerView, 'id' | 'avatar' | 'display_name' | 'frame' | 'title'>
export default function Ride({
  player,
  sound,
  done,
  preview = false,
}: {
  player: Rider
  sound: boolean
  done: () => void
  preview?: boolean
}) {
  const ref = useRef<HTMLDivElement>(null)
  const finish = useRef(done)
  const silenced = useRef(!sound)
  useLayoutEffect(() => {
    finish.current = done
  })
  useLayoutEffect(() => {
    if (!sound) silenced.current = true
    if (silenced.current) return
    const clip = new Audio(import.meta.env.BASE_URL + 'sounds/entrance-tuktuk.mp3')
    void clip.play().catch(() => {})
    return () => {
      clip.pause()
    }
  }, [sound])

  useLayoutEffect(() => {
    const root = ref.current!
    const canvas = root.querySelector<HTMLElement>('.ride-canvas')!
    const draw = animateRide(root)
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let frame = 0,
      last = -100
    function tick(now: number) {
      const elapsed = now - start
      if (elapsed >= (reduced ? 1500 : 5150) || document.hidden) {
        finish.current()
        return
      }
      frame = requestAnimationFrame(tick)
      if (now - last < 30) return
      last = now
      const bounds = root.getBoundingClientRect()
      const scale = Math.min(bounds.width / 390, bounds.height / 610, 1.22)
      if (!scale) return
      canvas.style.transform = `translate(-50%,-50%) scale(${scale})`
      const dest = !preview && document.getElementById('ride-to-' + player.id)?.getBoundingClientRect()
      const visible = dest && dest.top > 0 && dest.bottom < innerHeight
      const x = visible ? 195 + (dest.left + dest.width / 2 - bounds.left - bounds.width / 2) / scale : 195
      const y = visible ? 422 + (dest.top + dest.height / 2 - bounds.top - bounds.height / 2) / scale : 644
      draw(reduced ? 2.93 : elapsed / 1000, x, y)
      if (!visible && elapsed > 4100) canvas.style.opacity = String(Math.max(0, (4500 - elapsed) / 400))
    }
    tick(start)
    const hide = () => {
      if (document.hidden) finish.current()
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [player.id, preview])

  const src = avatarUrl(player.avatar)
  return (
    <div className={'ride ' + (preview ? 'ride-preview' : 'ride-lobby')} ref={ref} aria-hidden>
      <div id="shade" />
      <div className="ride-canvas">
        {/* Static, bundled artwork only. Player strings are rendered separately by React. */}
        <div dangerouslySetInnerHTML={{ __html: stage }} />
        <div id="msg">
          <span id="word1" dir="auto">
            {player.display_name}
          </span>{' '}
          <b id="word2">وصل!</b>
        </div>
        <div id="actor">
          <AvatarFrame frameId={player.frame}>
            {src ? (
              <img src={src} width="120" height="120" alt="" />
            ) : (
              <span className="ride-emoji">{player.avatar}</span>
            )}
          </AvatarFrame>
          <svg viewBox="0 0 120 120" className="absolute inset-0">
            <g id="spec">
              <path
                d="M12 52L109 48L107 54L102 55Q99 76 82 76Q66 76 62 57L56 58Q51 78 33 77Q19 76 17 58L12 57Z"
                fill="#11172f"
                stroke="#101730"
                strokeWidth="2"
              />
              <path
                d="M23 57l-1 1 4 11 12-13zM44 56L30 71l5 1 15-16zM70 54l-2 2 6 11 11-13zM91 54L78 69l5 1 14-16z"
                fill="#4667ad"
              />
              <path id="shine" d="M92 27L96 46L115 50L96 54L92 73L88 54L69 50L88 46Z" fill="white" />
            </g>
          </svg>
        </div>
        {player.title && (
          <div className="ride-title">
            <TitleTag title={player.title} />
          </div>
        )}
      </div>
    </div>
  )
}
