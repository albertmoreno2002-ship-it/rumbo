/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// En GitHub Pages la app vive en /<repo>/. El workflow define VITE_BASE.
const base = process.env.VITE_BASE ?? '/';

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Rumbo — metas 2027',
        short_name: 'Rumbo',
        description: 'Planifica y cumple tus metas: año, mes, semana y día.',
        lang: 'es',
        start_url: `${base}#/hoy`,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6efdf',
        theme_color: '#f6efdf',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Arranque', url: `${base}#/arranque`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Cierre de la noche', url: `${base}#/cierre`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
          { name: 'Hoy', url: `${base}#/hoy`, icons: [{ src: 'icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}', 'sw-extra.js'],
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        importScripts: ['sw-extra.js'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
