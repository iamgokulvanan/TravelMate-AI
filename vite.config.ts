import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/auth': 'http://127.0.0.1:8000',
      '/trips': 'http://127.0.0.1:8000',
      '/chat': 'http://127.0.0.1:8000',
      '/explore': 'http://127.0.0.1:8000',
      '/itineraries': 'http://127.0.0.1:8000',
      '/budgets': 'http://127.0.0.1:8000',
      '/db': 'http://127.0.0.1:8000',
      '/health': 'http://127.0.0.1:8000',
      '/docs': 'http://127.0.0.1:8000',
      '/openapi.json': 'http://127.0.0.1:8000',
    },
  },
  test: { environment: 'jsdom' },
})
