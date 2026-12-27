import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

// Isolated preview of the premium stickers. Not part of the app build.
export default defineConfig({
  root: 'preview',
  publicDir: '../public',
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      // The preview has no catalog to read, so the picker gets a fixed owned/locked split.
      { find: '@/economy/usePremiumReactions', replacement: fileURLToPath(new URL('./preview/fakeReactions.ts', import.meta.url)) },
      { find: '@', replacement: fileURLToPath(new URL('./src', import.meta.url)) },
    ],
  },
  build: { outDir: '../dist-preview', emptyOutDir: true },
})
