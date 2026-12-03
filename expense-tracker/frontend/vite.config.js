import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In development the browser calls /api on the Vite server, which forwards to the API.
// Same-origin requests let the httpOnly login cookie work, just like the Vercel rewrite in production.
// Docker sets VITE_PROXY_TARGET=http://backend:4000.
const apiTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:4000'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
})
