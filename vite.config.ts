// Build config: Vite + React, offline PWA (service worker caches the whole app), and Vitest settings.
/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import pkg from './package.json' with { type: 'json' }

// App version shown under the app name: major.minor from package.json (bump by hand for a big
// change) and the git commit count as the last number, so every commit gets a new version.
// The short commit id is kept too, to find the exact code. CI checks out full history for this.
function appVersion() {
  const git = (cmd: string) => {
    try {
      return execSync(cmd, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
    } catch {
      return ''
    }
  }
  const [major, minor] = pkg.version.split('.')
  const count = git('git rev-list --count HEAD') || '0'
  const sha = git('git rev-parse --short HEAD')
  return { version: `${major}.${minor}.${count}`, commit: sha }
}
const { version, commit } = appVersion()

export default defineConfig({
  // Relative base so the same build works on GitHub Pages (/6083-overlooking-scouting/) and locally.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version), __APP_COMMIT__: JSON.stringify(commit) },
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
