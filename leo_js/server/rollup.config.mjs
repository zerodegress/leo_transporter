import commonjs from '@rollup/plugin-commonjs'
import nodeResolve from '@rollup/plugin-node-resolve'
import alias from '@rollup/plugin-alias'
import json from '@rollup/plugin-json'
import swc from '@rollup/plugin-swc'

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
