import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  return {
    base: env.VITE_BASE_PATH || '/',
    plugins: [react()],
    server: { host: '0.0.0.0', port: 5173, strictPort: true, allowedHosts: true },
    preview: { host: '0.0.0.0', port: 4173, strictPort: true, allowedHosts: true },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('/recharts/') || id.includes('/d3-')) return 'charts'
            if (id.includes('/lucide-react/')) return 'icons'
            if (id.includes('/react/') || id.includes('/react-dom/') || id.includes('/scheduler/')) return 'react-vendor'
            return 'vendor'
          },
        },
      },
    },
  }
})
