import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { apiDevServer } from './server/devServer.js'

export default defineConfig({
  plugins: [
    react(),
    apiDevServer({
      '/api/fetch': async () => (await import('./server/proxy.js')).handleFetch,
      '/api/pick-fields': async () => (await import('./server/pickFields.js')).handlePickFields,
    }),
  ],
})
