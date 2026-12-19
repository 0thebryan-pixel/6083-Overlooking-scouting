// Build config: Vite + React, offline PWA (service worker caches the whole app), and Vitest settings.
/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // Relative base so the same build works on GitHub Pages (/6083-overlooking-scouting/) and locally.
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      // Registered in main.tsx: a new version waits and is applied only when no match is being scouted,
      // so a deploy never reloads a scout's phone in the middle of a match.
      injectRegister: false,
      includeAssets: ['icon.svg'],
      manifest: {
        name: '6083 OVERLOOKING Scouting',
        short_name: '6083 Scout',
        description: 'Offline match scouting for FRC team 6083',
        theme_color: '#0b3d91',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: './',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      // clientsClaim: once applied, the new version controls open pages without closing every tab.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,json}'], clientsClaim: true },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
})
