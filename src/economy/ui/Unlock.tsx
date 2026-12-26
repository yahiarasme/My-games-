import { useFirstSeen } from '@/hooks/useFirstSeen'
import { FramedAvatar } from './FrameTile'
import './unlock.css'

export function Unlock({ id }: { id: string }) {
  const first = useFirstSeen('fakka-unlock-demo:' + id)
  return <div className={first ? 'frame-unlock' : 'py-6'} aria-hidden="true">
    {first && Array.from({ length: 12 }, (_, i) => (
      <i key={i} style={{ transform: `rotate(${i * 30}deg)`, color: ['#ff512d','#ffbe16','#159aab'][i%3] }} />
    ))}
    <FramedAvatar frameId={id} size="xl" />
  </div>
}
