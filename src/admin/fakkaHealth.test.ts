import { describe, expect, it } from 'vitest'
import { healthLines } from './FakkaHealth'
import type { FakkaHealth } from './types'

const base: FakkaHealth = { last_run_at: null, monitor_stale: false, webhook_set: false, open: [], recent: [] }

describe('fakka health lines', () => {
  it('shows nothing when healthy', () => expect(healthLines(base)).toEqual([]))
  it('lists each open alert and a stopped monitor', () => {
    const h = { ...base, monitor_stale: true, open: [{ kind: 'wallet_mismatch', opened_at: '', last_seen_at: '', detail: {} }] }
    expect(healthLines(h)).toHaveLength(2)
  })
})
