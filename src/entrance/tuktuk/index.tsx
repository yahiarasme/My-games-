import { avatarUrl } from '@/lib/identity'
import type { EntranceDef } from '../types'

function TukArt({ size = 88 }: { size?: number }) {
  return <img alt="" width={size} height={size} src={avatarUrl('tuktuk')!} />
}

export const TUKTUK = 'entrance-tuktuk'

export const tuktuk: EntranceDef = {
  sku: TUKTUK,
  note: 'دخلة التوكتوك بتظهر للشلة لما تدخل اللمّة',
  badge: 'دخلة التوكتوك',
  active: 'دخلة التوكتوك شغّالة!',
  duration: 5150,
  sound: 'entrance-tuktuk.mp3',
  previewBox: 'h-64',
  load: () => import('./Ride'),
  Thumb: TukArt,
  Badge: () => <TukArt size={21} />,
  badgeClass: 'bg-reward',
}
