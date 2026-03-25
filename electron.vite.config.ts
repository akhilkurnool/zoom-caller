import { resolve } from 'path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { config } from 'dotenv'

const dotenvResult = config()
const GOOGLE_CLIENT_ID = dotenvResult.parsed?.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID || ''

export default defineConfig({
  main: {
    define: {
      'process.env.GOOGLE_CLIENT_ID': JSON.stringify(GOOGLE_CLIENT_ID),
      'process.env.GOOGLE_CLIENT_SECRET': JSON.stringify(dotenvResult.parsed?.GOOGLE_CLIENT_SECRET || process.env.GOOGLE_CLIENT_SECRET || '')
    }
  },
  preload: {},
  renderer: {
    resolve: {
      alias: {
        '@renderer': resolve('src/renderer/src')
      }
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'src/renderer/index.html'),
          settings: resolve(__dirname, 'src/renderer/settings/index.html'),
          'call-panel': resolve(__dirname, 'src/renderer/call-panel/index.html'),
        }
      }
    }
  }
})
