/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import pkg from './package.json' with { type: 'json' }

// BASE_PATH lets the app be served from a sub-path, e.g. GitHub Pages: BASE_PATH=/order-tracker/
const base = process.env.BASE_PATH ?? '/'

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Order Tracker',
        short_name: 'Orders',
        description: 'Track clients, orders, payments and profit for personal shoppers. Works offline.',
        theme_color: '#0F5560',
        background_color: '#E8ECEF',
        display: 'standalone',
        orientation: 'portrait',
        id: base,
        categories: ['business', 'finance', 'productivity'],
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon-monochrome-512.png', sizes: '512x512', type: 'image/png', purpose: 'monochrome' },
        ],
        // Shown in the install dialog on Android and computers.
        screenshots: [
          { src: 'guide/home.webp', sizes: '600x1231', type: 'image/webp', form_factor: 'narrow', label: 'See what you are owed at a glance' },
          { src: 'guide/order.webp', sizes: '600x1231', type: 'image/webp', form_factor: 'narrow', label: 'Your fee is worked out for you' },
          { src: 'guide/owed.webp', sizes: '600x1231', type: 'image/webp', form_factor: 'narrow', label: 'Who owes you, biggest first' },
          { src: 'guide/stats.webp', sizes: '600x1231', type: 'image/webp', form_factor: 'narrow', label: 'Money in and profit by month' },
          { src: 'guide/wide.webp', sizes: '1280x800', type: 'image/webp', form_factor: 'wide', label: 'Works on a computer too' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,ico,webmanifest,woff2}'],
        // Only needed while installing or sharing, so not worth everyone's data.
        globIgnores: ['splash/**', 'social-preview.png', 'guide/wide.webp'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
