import { createSignal } from 'solid-js/types/server/reactive.js'
import styles from './index.module.less'

export const LeoTester = () => {
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | undefined>(
    undefined,
  )
  return (
    <div style={styles['leo-tester']}>
      <canvas ref={canvas => setCanvas(canvas)} />
    </div>
  )
}
