import commonjs from '@rollup/plugin-commonjs'
import nodeResolve from '@rollup/plugin-node-resolve'
import alias from '@rollup/plugin-alias'
import json from '@rollup/plugin-json'
import swc from '@rollup/plugin-swc'
import replace from '@rollup/plugin-replace'
import polyfillNode from 'rollup-plugin-polyfill-node'

import path from 'path'
import { promises as fs } from 'fs'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/** @type {Record<string, string>} */
const vfs = await (async () => {
  const baseDir = path.normalize(
    path.join(path.dirname(__dirname), 'web', 'dist'),
  )
  const indexHtml = (
    await fs.readFile(path.join(baseDir, 'index.html'))
  ).toString()
  const assets = await (async () => {
    /** @type {Record<string, string>} */
    const assets = {}
    for (const file of await fs.readdir(path.join(baseDir, 'assets'))) {
      assets[`/assets/${file}`] = await fs.readFile(
        path.join(baseDir, 'assets', file),
      )
    }
    return assets
  })()
  return {
    '/index.html': indexHtml,
    ...assets,
  }
})()

/** @type {import('rollup').RollupOptions} */
export default {
  input: './src/index.ts',
  output: {
    file: './dist/index.min.js',
    format: 'cjs',
    sourcemap: 'inline',
  },
  plugins: [
    json(),
    alias({
      entries: [{ find: 'rosnodejs', replacement: 'rosnodejs2' }],
    }),
    commonjs(),
    nodeResolve(),
    replace({
      __WEBVFS__: JSON.stringify(vfs),
      preventAssignment: true,
    }),
    polyfillNode(),
    swc({
      swc: {
        jsc: {
          target: 'es5',
          minify: {
            compress: true,
          },
        },
      },
    }),
  ],
}
