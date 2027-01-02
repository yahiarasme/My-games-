import { ChevronLeft } from 'lucide-react'
import { useEffect, useState } from 'react'
import { api } from '@/lib/api'
import { navigate } from '@/lib/router'
import icon from './art/icon.svg'
import { Thanks } from './Thanks'
import type { SupportState } from './treats'

/** The way in from the home page. Nothing shows while the feature is off or the server cannot be reached. */
export function SupportEntry({ name }: { name: string }) {
  const [state, setState] = useState<SupportState | null>(null)
  useEffect(() => {
    let alive = true
    api.support().then((s) => { if (alive) setState(s) }).catch(() => {})
    return () => { alive = false }
  }, [])
  return (
    <>
      {state?.enabled && (
        <button onClick={() => navigate('/support')}
          className="press flex min-h-12 items-center gap-2 rounded-2xl bg-surface px-3 text-start text-sm font-bold ring-1 ring-line">
          <img src={icon} alt="" aria-hidden="true" width={32} height={32} />
          <span className="flex-1">اعزم صاحب اللعبة</span>
          <ChevronLeft size={18} aria-hidden />
        </button>
      )}
      {state?.thanks && <Thanks key={state.thanks.id} thanks={state.thanks} name={name} onClose={() => setState({ ...state, thanks: null })} />}
    </>
  )
}
