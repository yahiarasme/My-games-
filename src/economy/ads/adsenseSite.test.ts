import { expect, it } from 'vitest'
import { adsenseSite } from './adsenseSite'

it('publishes nothing without a real publisher id', () => {
  for (const id of [undefined, '', 'ca-pub-test', 'pub-1234567890123456', 'ca-pub-123']) expect(adsenseSite(id)).toBeNull()
})

it('derives the meta tag and the ads.txt line from the id', () => {
  expect(adsenseSite('ca-pub-1234567890123456')).toEqual({
    meta: { name: 'google-adsense-account', content: 'ca-pub-1234567890123456' },
    adsTxt: 'google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n',
  })
})
