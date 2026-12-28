/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { adsenseSite } from './src/economy/ads/adsenseSite.ts'

/** With a real VITE_ADSENSE_CLIENT, adds AdSense's ownership meta tag and /ads.txt. Without one, adds nothing. */
function adsense(): Plugin {
  let site: ReturnType<typeof adsenseSite> = null
  return {
    name: 'adsense-site',
    apply: 'build',
    configResolved(config) {
      site = adsenseSite(loadEnv(config.mode, config.root).VITE_ADSENSE_CLIENT)
    },
    transformIndexHtml: () => site ? [{ tag: 'meta', attrs: site.meta, injectTo: 'head' }] : [],
    generateBundle() {
      if (site) this.emitFile({ type: 'asset', fileName: 'ads.txt', source: site.adsTxt })
    },
  }
}

export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), tailwindcss(), adsense()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        privacy: fileURLToPath(new URL('./privacy/index.html', import.meta.url)),
        howToPlay: fileURLToPath(new URL('./how-to-play/index.html', import.meta.url)),
        terms: fileURLToPath(new URL('./terms/index.html', import.meta.url)),
      },
    },
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
})
