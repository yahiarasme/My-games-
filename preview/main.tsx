import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './app.css'
import '../src/components/reactions.css'
import { OnionSticker } from '../src/components/OnionSticker'
import { CamelBravo } from '../src/components/CamelBravo'
import { TeaSticker } from '../src/components/TeaAndBean'
import { CrewSticker, crewLabels, type CrewKind } from '../src/components/stickers/CoffeeCrewStickers'
import { PremiumSticker, premiumLabels } from '../src/components/stickers/PremiumStickers'
import type { PremiumKind } from '../src/components/stickers/PremiumStickers'
import { AnswerReactions, ReactionRoom } from '../src/components/AnswerReactions'
import { ShopProvider } from '../src/economy/ui/shopStore'
import { Shop } from '../src/economy/ui/Shop'
import { Inventory } from '../src/economy/ui/Inventory'
import { ItemSheet } from '../src/economy/ui/ItemSheet'
import { useShop } from '../src/economy/ui/shopStore'

type Item = { id: string; label: string; free: boolean; node: () => React.ReactNode }
const items: Item[] = [
  { id: 'pro', label: 'حرام عليك', free: true, node: () => <OnionSticker /> },
  { id: 'laugh', label: 'عفارم عليك', free: true, node: () => <TeaSticker /> },
  { id: 'doubt', label: 'أحلى فتي', free: true, node: () => <CamelBravo /> },
  ...(['chicken', 'donkey', 'croc'] as PremiumKind[]).map(k => ({
    id: k, label: premiumLabels[k], free: false, node: () => <PremiumSticker kind={k} />,
  })),
  ...(['cat', 'frog', 'rooster'] as CrewKind[]).map(k => ({
    id: k, label: crewLabels[k], free: false, node: () => <CrewSticker kind={k} />,
  })),
]

function useReplays() {
  const [n, setN] = useState<Record<string, number>>({})
  return { n, replay: (id: string) => setN(o => ({ ...o, [id]: (o[id] ?? 0) + 1 })),
    all: () => setN(o => Object.fromEntries(items.map(i => [i.id, (o[i.id] ?? 0) + 1]))) }
}

function Picker({ n }: { n: Record<string, number> }) {
  return (
    <div className="reaction-picker" style={{ position: 'static', width: '100%', display: 'block' }}>
      <div className="grid grid-cols-3 gap-1 p-2">
        {items.map(i => (
          <button key={i.id} type="button" aria-label={i.label} data-kind={i.id}>
            <span key={n[i.id] ?? 0} className="contents">{i.node()}</span>
            <span>{i.label}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

type Mode = 'animated' | 'static' | 'peak'
const MODES: { id: Mode; label: string }[] = [
  { id: 'animated', label: 'متحرّك' }, { id: 'static', label: 'ساكن' }, { id: 'peak', label: 'ذروة الحركة' },
]
/** Freeze each premium sticker at its most expressive moment (seconds into its loop). */
const PEAK_CSS = `
.mode-static .ps *{animation:none!important}
.mode-peak .ps *{animation-play-state:paused!important}
.mode-peak .ps-chicken *{animation-delay:-1.2s!important}
.mode-peak .ps-donkey *{animation-delay:-1.3s!important}
.mode-peak .ps-croc *{animation-delay:-1.3s!important}
.mode-peak .ps-cat *{animation-delay:-2.3s!important}
.mode-peak .ps-frog *{animation-delay:-1.8s!important}
.mode-peak .ps-rooster *{animation-delay:-2.6s!important}
.zoom svg{width:100%;height:auto}`

function App() {
  const { n, replay, all } = useReplays()
  const [mode, setMode] = useState<Mode>('animated')
  const premium = items.filter(i => !i.free)
  return (
    <main className={`mx-auto max-w-[430px] p-4 pb-16 mode-${mode}`} style={{ background: 'var(--cream)', minHeight: '100dvh' }}>
      <style>{PEAK_CSS}</style>
      <h1 className="text-2xl font-black">شِلّة القهوة</h1>
      <p className="mt-1 text-sm text-ink-soft">الستيكرات الستة المدفوعة جنب التلاتة المجانية. نفس المقاس ونفس التفاعل.</p>
      <div role="group" aria-label="وضع المعاينة" className="mt-3 grid grid-cols-3 gap-1 rounded-full bg-white p-1 ring-1 ring-line">
        {MODES.map(m => (
          <button key={m.id} type="button" aria-pressed={mode === m.id} onClick={() => setMode(m.id)}
            className={'min-h-11 rounded-full text-sm font-bold ' + (mode === m.id ? 'bg-ink text-white' : 'text-ink-soft')}>{m.label}</button>
        ))}
      </div>

      <h2 className="mt-6 mb-2 font-black">١. التسعة بنفس المقاس</h2>
      <div className="grid grid-cols-3 gap-2">
        {items.map(i => (
          <div key={i.id} className="rounded-2xl bg-white p-2 text-center" style={{ border: '2px solid var(--navy)' }}>
            <div className="reaction-picker" style={{ all: 'unset', display: 'block' }}>
              <button type="button" aria-label={i.label} style={{ width: '100%', display: 'grid', placeItems: 'center', gap: 6 }}
                onClick={() => replay(i.id)} className="font-extrabold">
                <span key={n[i.id] ?? 0} className="contents reaction-picker">{i.node()}</span>
                <span className="text-[11px] leading-tight" style={{ whiteSpace: 'normal' }}>{i.label}</span>
              </button>
            </div>
            <div className="mt-1 text-[10px] text-ink-soft">{i.free ? 'مجاني' : 'مدفوع'}</div>
            <button type="button" onClick={() => replay(i.id)} className="mt-1 w-full rounded-full text-[11px] font-bold"
              style={{ background: 'var(--yellow)', border: '1.5px solid var(--navy)', padding: '3px 0' }}>إعادة</button>
          </div>
        ))}
      </div>
      <button type="button" onClick={all} className="mt-2 w-full rounded-full font-black"
        style={{ background: 'var(--navy)', color: 'white', padding: '8px 0' }}>إعادة تشغيل الكل</button>

      <h2 className="mt-8 mb-2 font-black">٢. بالمقاس الفعلي في اللعبة</h2>
      <ul className="list-none p-0">
        <li className="relative rounded-2xl bg-white p-3" style={{ border: '2px solid var(--navy)' }}>
          <div className="text-xs text-ink-soft">سلمى</div>
          <div className="text-lg font-black">كشري</div>
          <span className="flex flex-wrap justify-end gap-1 pt-1">
            {items.map((i, k) => (
              <span key={i.id} className="reaction-chip" data-kind={i.id} data-mine={k === 4}>
                <span key={n[i.id] ?? 0} className="contents">{i.node()}</span><span className="text-[11px]">{i.label} </span>{k % 3 + 1}
              </span>
            ))}
          </span>
        </li>
      </ul>
      <div className="mt-2"><Picker n={n} /></div>

      <h2 className="mt-8 mb-2 font-black">٣. تكبير للمراجعة فقط</h2>
      <div className="grid grid-cols-3 gap-2">
        {premium.map(i => (
          <div key={i.id} className="rounded-2xl bg-white p-1" style={{ border: '2px solid var(--navy)' }}>
            <div key={n[i.id] ?? 0} className="zoom">{i.node()}</div>
          </div>
        ))}
      </div>
    </main>
  )
}

function Kiosk() {
  const { view } = useShop()
  return <main className="mx-auto flex max-w-[430px] flex-col gap-4 p-4" style={{ background: 'var(--cream)', minHeight: '100dvh' }}>
    {view === 'shop' ? <Shop /> : <Inventory />}
    <ItemSheet />
  </main>
}

/** The real picker and chips from the app, answering one friend's answer. */
function RealPicker() {
  return (
    <ReactionRoom.Provider value={{ id: 'preview', refresh: async () => {} }}>
      <main className="mx-auto max-w-[430px] p-4" style={{ background: 'var(--cream)', minHeight: '100dvh' }}>
        <ul className="list-none p-0 pt-40">
          <li className="relative rounded-2xl bg-white p-3" style={{ border: '2px solid var(--navy)' }}>
            <div className="text-xs text-ink-soft">سلمى</div>
            <div className="text-lg font-black">كشري</div>
            <AnswerReactions target="t" name="سلمى" mine={false} reactions={[
              { kind: 'chicken', total: 2, mine: false }, { kind: 'croc', total: 1, mine: false }, { kind: 'laugh', total: 1, mine: true }]} />
          </li>
        </ul>
      </main>
    </ReactionRoom.Provider>
  )
}

const view = new URLSearchParams(location.search).get('view')
createRoot(document.getElementById('root')!).render(<StrictMode>
  {view === 'kiosk' ? <ShopProvider balance={250}><Kiosk /></ShopProvider> : view === 'picker' ? <RealPicker /> : <App />}
</StrictMode>)
