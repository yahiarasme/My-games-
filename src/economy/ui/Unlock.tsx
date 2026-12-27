import { useFirstSeen } from '@/hooks/useFirstSeen'
import { FramedAvatar } from './FrameTile'
import './unlock.css'

export function Unlock({ id }: { id: string }) {
  const first = useFirstSeen('fakka-unlock:' + id)
  return <div className={first ? 'frame-unlock' : 'grid h-52 place-items-center'} aria-hidden="true">
    {first && Array.from({ length: 12 }, (_, i) => (
      <i key={i} style={{ transform: `rotate(${i * 30}deg)`, color: ['#ff512d','#ffbe16','#159aab'][i%3] }} />
    ))}
    <FramedAvatar frameId={id} size="2xl" />
  </div>
}
