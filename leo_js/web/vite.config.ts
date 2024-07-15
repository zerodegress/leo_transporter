import { defineConfig, Plugin } from 'vite'
import solid from 'vite-plugin-solid'
import wasm from 'vite-plugin-wasm'
import { execSync, spawnSync } from 'child_process'
import { dirname, join } from 'path'
import { fileURLToPath } from 'url'
import topLevelAwait from 'vite-plugin-top-level-await'

const __dirname = dirname(fileURLToPath(import.meta.url))

export const runWasmBindgenPlugin: () => Plugin = () => {
  return {
    name: 'run-wasm-bindgen-plugin',
    buildStart(_options) {
      try {
        execSync(
          'cd ../..; cargo build --package leorust_transform --target wasm32-unknown-unknown --release',
        )
        spawnSync('wasm-bindgen', [
          '--out-dir',
          join(__dirname, 'autogen', 'transform'),
          '../../target/wasm32-unknown-unknown/release/leorust_transform.wasm',
        ])
      } catch (err) {
        console.error('maybe you need to install wasm-bindgen / cargo')
      }
    },
  }
}

export default defineConfig({
  plugins: [solid(), topLevelAwait(), wasm(), runWasmBindgenPlugin()],
  server: {
    proxy: {
      '/ws': {
        target: 'http://192.168.31.200:9090',
        changeOrigin: true,
        ws: true,
      },
    },
  },
})
