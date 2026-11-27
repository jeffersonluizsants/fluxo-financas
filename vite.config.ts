import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const API_PORT = process.env.API_PORT ?? '3001'

export default defineConfig({
  plugins: [react()],
  // No Vercel, os arquivos estáticos precisam estar em public/**.
  publicDir: false,
  build: {
    outDir: process.env.VERCEL === '1' ? 'public' : 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    host: true,
    open: false,
    proxy: {
      '/api': {
        target: `http://localhost:${API_PORT}`,
        changeOrigin: true,
      },
    },
  },
})
