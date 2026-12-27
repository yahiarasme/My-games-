import { useEffect, useRef } from 'react'
import face from './coin/export/fakka.svg'
import './spin.css'

// Sample the twelve scallops of the approved face in its 256-unit viewBox.
const points = Array.from({ length: 72 }, (_, i) => {
  const angle = Math.floor(i / 6) * Math.PI / 6
  const t = i % 6 / 6
  const x = 27.43 * (2 * t - 1)
  const y = -102.39 - 55.22 * t * (1 - t)
  return [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
})

const edges = points.map(([x, y], i) => {
  const [u, v] = points[(i + 1) % points.length]
  const angle = Math.atan2(v - y, u - x)
  return {
    width: Math.hypot(u - x, v - y) / 256 * 100 + 0.6 + '%',
    backgroundColor: ['#b95013', '#e67812', '#ffac19', '#ffcf42', '#ee8412', '#bd5112'][i % 6],
    transform: `translate(-50%,-50%) translate3d(${(x + u) / 512}em,${(y + v) / 512}em,0) rotateZ(${angle}rad) rotateX(90deg)`,
  }
})

export function CoinSpin({ size = 64 }: { size?: number }) {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const sync = () => {
      if (ref.current) ref.current.style.animationPlayState = document.hidden ? 'paused' : 'running'
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  return (
    <span className="fakka-spin" aria-hidden="true" ref={ref} style={{ fontSize: size }}>
      {edges.map((style, i) => <span key={i} style={style} />)}
      <img src={face} alt="" />
      <img src={face} alt="" />
    </span>
  )
}
