import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the browser calls /api on the Vite server, which forwards to the API.
// Same-origin requests let the httpOnly login cookie work, just like the Vercel rewrite in production.
// Docker sets VITE_PROXY_TARGET=http://backend:4000.
const apiTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:4000'
const proxy = { '/api': { target: apiTarget, changeOrigin: true } }

// `npm run preview` serves the production build with the same security headers Vercel will send
// (read from vercel.json), so the Content-Security-Policy can be tested before deploying.
// HSTS is left out locally: it would pin http://localhost to HTTPS in your browser.
const vercel = JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8'))
const productionHeaders = Object.fromEntries(
  vercel.headers
    .find((rule) => rule.source === '/(.*)')
    .headers.filter(({ key }) => key !== 'Strict-Transport-Security')
    .map(({ key, value }) => [key, key === 'Content-Security-Policy' ? value.replace('; upgrade-insecure-requests', '') : value]),
)

export default defineConfig({
  plugins: [react()],
  // No source maps in production: the browser gets compiled code only, not the original source.
  build: { sourcemap: false },
  server: { proxy },
  preview: { proxy, headers: productionHeaders },
})
