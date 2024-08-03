import { defineConfig, Plugin } from 'vite'
import solid from 'vite-plugin-solid'
import wasm from 'vite-plugin-wasm'
import { dirname } from 'path'
import { fileURLToPath } from 'url'
import topLevelAwait from 'vite-plugin-top-level-await'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [solid(), topLevelAwait(), wasm()],
  server: {
    cors: {
      origin: '*',
    },
    proxy: {
      '/ws': {
        target: 'http://192.168.31.200:9090',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
