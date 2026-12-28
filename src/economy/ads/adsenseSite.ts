/**
 * What AdSense needs to find on the site, derived from the publisher id alone.
 * Used by vite.config.ts at build time. Neither piece loads a script or shows an ad.
 */
export function adsenseSite(client: string | undefined) {
  const id = /^ca-(pub-\d{16})$/.exec(client?.trim() ?? '')?.[1]
  if (!id) return null
  return {
    meta: { name: 'google-adsense-account', content: `ca-${id}` },
    // f08c47fec0942fa0 is Google's own certification authority id, the same for every publisher.
    adsTxt: `google.com, ${id}, DIRECT, f08c47fec0942fa0\n`,
  }
}
