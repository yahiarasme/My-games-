import { Character } from './Character'
import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { AVATARS, AVATAR_LABELS } from '@/lib/identity'
import { cn } from '@/lib/cn'

export function IdentityFields({
  name,
  avatar,
  onName,
  onAvatar,
  autoFocus,
}: {
  name: string
  avatar: string
  onName: (v: string) => void
  onAvatar: (v: string) => void
  autoFocus?: boolean
}) {
  const [flash, setFlash] = useState({ id: "", beat: 0 })
  return (
    <div className="flex flex-col gap-4">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-medium text-ink-soft">اسمك في اللعبة</span>
        <Input
          value={name}
          onChange={(e) => onName(e.target.value)}
          maxLength={24}
          placeholder="مثلًا: يحيى"
          autoComplete="nickname"
          enterKeyHint="go"
          autoFocus={autoFocus}
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-ink-soft">اختار شخصيتك</legend>
        <div className="grid grid-cols-5 gap-2">
          {AVATARS.map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => { setFlash(f => ({ id: a, beat: f.beat + 1 })); onAvatar(a) }}
              aria-pressed={avatar === a}
              aria-label={`الصورة ${AVATAR_LABELS[a]}`}
              className={cn(
                'avatar-option relative grid aspect-square place-items-center rounded-2xl text-2xl transition',
                avatar === a ? 'scale-105 bg-primary ring-2 ring-ink' : 'bg-surface ring-1 ring-line hover:bg-bg',
              )}
            >
              <Character id={a} play={flash.id === a} key={flash.id === a ? flash.beat : 0} className="p-1" />
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
