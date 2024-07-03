import { defineConfig } from 'vite'
import solid from 'vite-plugin-solid'

export default defineConfig({
  plugins: [solid()],
  server: {
    proxy: {
      '/api': {
        target: 'http://192.168.31.200:5679',
        changeOrigin: true,
      },
      '/ws': {
        target: 'http://192.168.31.200:5679',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
