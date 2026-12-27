import { googleH5 } from './googleH5'

export type AdOutcome = 'viewed' | 'dismissed' | 'nofill'
/** Starts a prepared ad. Call it straight from the player's tap. `onPlay` runs just before the ad covers the page. */
export type StartAd = (onPlay: () => void) => Promise<AdOutcome>
/** Finds an ad without showing it. Null: nothing to show now. */
export type AdProvider = () => Promise<StartAd | null>

export const TEST_AD_MS = 6_000
let endTestAd: ((o: AdOutcome) => void) | null = null
/** The simulated ad is drawn by AdHost, which reports how it ended here. */
export const finishTestAd = (o: AdOutcome) => { endTestAd?.(o); endTestAd = null }
const testAd: AdProvider = async () => onPlay => new Promise(resolve => { endTestAd = resolve; onPlay() })

/** Keyed by app_private.ad_rollout.provider. The server decides which one runs. */
export const PROVIDERS: Record<string, AdProvider | undefined> = { test: testAd, 'google-h5': googleH5 }
