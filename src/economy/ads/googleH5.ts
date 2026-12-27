import type { AdOutcome, AdProvider } from './providers'

/**
 * AdSense H5 Games Ads (Ad Placement API), rewarded placement.
 * https://developers.google.com/ad-placement/apis/adbreak
 * The script loads only after a player asks for an ad, so nobody else is tracked or slowed down.
 */
type BreakStatus = 'viewed' | 'dismissed' | (string & {})
interface RewardBreak {
  type: 'reward'
  name: string
  beforeReward: (showAd: () => void) => void
  beforeAd: () => void
  adDismissed: () => void
  adViewed: () => void
  adBreakDone: (info: { breakStatus: BreakStatus }) => void
}
interface AdConfig { preloadAdBreaks: 'on' | 'auto'; sound: 'on' | 'off'; onReady: () => void }
declare global { interface Window { adsbygoogle?: { push: (o: unknown) => unknown } } }

const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT as string | undefined
const TEST = import.meta.env.VITE_ADSENSE_TEST === 'on'
const TIMEOUT_MS = 12_000
const push = (o: RewardBreak | AdConfig) => { (window.adsbygoogle ??= [] as unknown[]).push(o) }

let ready: Promise<boolean> | null = null
function load(): Promise<boolean> {
  if (!CLIENT) return Promise.resolve(false)
  return ready ??= new Promise<boolean>(resolve => {
    const script = document.createElement('script')
    // A blocked or failed load may work on the next tap.
    const failed = () => { ready = null; resolve(false) }
    const timer = window.setTimeout(failed, TIMEOUT_MS)
    script.async = true
    script.crossOrigin = 'anonymous'
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`
    if (TEST) script.dataset.adbreakTest = 'on'
    script.onerror = () => { window.clearTimeout(timer); script.remove(); failed() }
    document.head.append(script)
    push({ preloadAdBreaks: 'on', sound: 'on', onReady: () => { window.clearTimeout(timer); resolve(true) } })
  })
}

export const googleH5: AdProvider = async () => {
  if (!(await load())) return null
  return new Promise(resolve => {
    let onPlay = () => {}
    let viewed = false
    let finish: (o: AdOutcome) => void = () => {}
    const outcome = new Promise<AdOutcome>(r => { finish = r })
    const timer = window.setTimeout(() => resolve(null), TIMEOUT_MS)
    push({
      type: 'reward',
      name: 'fakka-reward',
      beforeReward: showAd => {
        window.clearTimeout(timer)
        resolve(play => { onPlay = play; showAd(); return outcome })
      },
      // Synchronous by contract. An open <dialog> sits above everything, Google's ad included.
      beforeAd: () => {
        onPlay()
        document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach(d => d.close())
      },
      adDismissed: () => finish('dismissed'),
      adViewed: () => { viewed = true; finish('viewed') },
      adBreakDone: info => {
        window.clearTimeout(timer)
        finish(viewed || info.breakStatus === 'viewed' ? 'viewed' : info.breakStatus === 'dismissed' ? 'dismissed' : 'nofill')
        resolve(null) // no effect once an ad was offered
      },
    })
  })
}
