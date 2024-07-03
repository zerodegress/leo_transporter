import { createMemo, createSignal, For, onCleanup } from 'solid-js'
import styles from './index.module.less'
import { createWS, makeWS } from '@solid-primitives/websocket'

export const WsTester = (props: {
  path: string
  additionalPath?: boolean
  searchParams?: {
    name: string
  }[]
}) => {
  const [additionalPath, setAdditionalPath] = createSignal<string>('')
  const [searchParams, setSearchParams] = createSignal<Record<string, string>>(
    props.searchParams
      ? Object.fromEntries(props.searchParams.map(x => [x.name, '']))
      : {},
  )
  const [lines, setLines] = createSignal('')
  const [ws, setWs] = createSignal<WebSocket | undefined>(undefined)
  const wsUrl = createMemo(
    () =>
      `${props.path}${props.additionalPath ? `/${additionalPath()}` : ''}${props.searchParams ? `?${new URLSearchParams(searchParams()).toString()}` : ''}`,
  )
  const newWsConnection = (url: string) => {
    const prevWs = ws()
    if (prevWs) {
      prevWs.close()
    }
    const newWs = makeWS(url)
    newWs.addEventListener('message', ev => {
      ;(ev.data as Blob)
        .text()
        .then(text => setLines(prev => `${prev}${prev ? '\n' : ''}${text}`))
    })
    setWs(newWs)
  }
  const closeWsConnection = () => {
    const curWs = ws()
    if (curWs) {
      curWs.close()
    }
    setWs(undefined)
  }
  onCleanup(() => {
    closeWsConnection()
  })

  return (
    <div class={styles['ws-tester']}>
      <div>{props.path}</div>
      <div class={styles['ws-tester-params']}>
        <For each={props.searchParams}>
          {item => (
            <div class={styles['ws-tester-params-item']}>
              <div>{item.name}</div>
              <input
                value={searchParams()[item.name]}
                onChange={ev =>
                  setSearchParams(params => ({
                    ...params,
                    [item.name]: ev.target.value,
                  }))
                }
              />
            </div>
          )}
        </For>
        {props.additionalPath && (
          <div class={styles['ws-tester-params-item']}>
            <div>AddtionalPath</div>
            <input
              value={additionalPath()}
              onChange={ev => setAdditionalPath(ev.target.value)}
            />
          </div>
        )}
      </div>
      <div class={styles['ws-tester-conn-button-set']}>
        <button onClick={() => newWsConnection(wsUrl())}>Connect</button>
        <button onClick={() => closeWsConnection()}>Disconnect</button>
      </div>

      <textarea rows={5} value={lines()} disabled={true} />
    </div>
  )
}
