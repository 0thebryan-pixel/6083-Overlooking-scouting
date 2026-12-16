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
      registerType: 'autoUpdate',
      // Registered in main.tsx so a new version reloads the page by itself (the scout session survives reloads).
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
      // skipWaiting + clientsClaim: a new version takes over at once instead of waiting for every tab to close.
      workbox: { globPatterns: ['**/*.{js,css,html,svg,json}'], skipWaiting: true, clientsClaim: true },
    }),
  ],
  test: {
    environment: 'jsdom',
    // cloud/ has its own tests that run in Cloudflare's runtime (cd cloud && npm test).
    exclude: ['**/node_modules/**', 'cloud/**'],
    setupFiles: ['./src/test-setup.ts'],
  },
})
