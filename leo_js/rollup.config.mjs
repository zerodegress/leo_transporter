import typescript from '@rollup/plugin-typescript'
import terser from '@rollup/plugin-terser'
import babel from '@rollup/plugin-babel'
import commonjs from '@rollup/plugin-commonjs'
import nodeResolve from '@rollup/plugin-node-resolve'
import alias from '@rollup/plugin-alias'

/** @type {import('rollup').RollupOptions} */
export default {
  input: './src/index.ts',
  output: {
    file: './dist/index.min.js',
    format: 'cjs',
  },
  plugins: [
    typescript(),
    babel({
      babelHelpers: 'bundled',
    }),
    alias({
      entries: [{ find: 'rosnodejs', replacement: 'rosnodejs2' }],
    }),
    commonjs(),
    nodeResolve(),
    terser(),
  ],
}
