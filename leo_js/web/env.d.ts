declare module '@wasm-tool/rollup-plugin-rust' {
  import { Plugin } from 'vite'
  const rust: () => Plugin
  export default rust
}
