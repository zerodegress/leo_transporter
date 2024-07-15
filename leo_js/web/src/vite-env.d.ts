/// <reference types="vite/client" />

declare module '*.toml' {
  const exports: () => Promise<Record<string, unknown>>
  export default exports
}
