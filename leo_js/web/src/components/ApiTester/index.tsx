import { createSignal } from 'solid-js'
import styles from './index.module.less'
import { For } from 'solid-js'
import { createContext } from 'solid-js'
import { useContext } from 'solid-js'
import { createMemo } from 'solid-js'
import { createLeo } from '@leojs/client'
import { createEffect } from 'solid-js'

export const ApiTester = (props: {
  path: string
  params: {
    name: string
    type: 'string' | 'int' | 'float' | 'array' | 'object'
  }[]
}) => {
  const apiTarget = createMemo(() => '')
  const [params, setParams] = createSignal<{ [name: string]: string }>(
    Object.fromEntries(props.params.map(({ name }) => [name, ''])),
  )
  const [response, setResponse] = createSignal<
    Record<string, unknown> | undefined
  >()

  createEffect(() => {
    console.log('changed')
    console.log(params())
  })

  return (
    <div class={styles['api-tester']}>
      <div>{props.path}</div>
      <div class={styles['api-tester-items']}>
        <For each={props.params}>
          {({ name, type }, index) => (
            <div class={styles['api-tester-item']}>
              <div>{name}</div>
              <input
                value={(() => {
                  switch (type) {
                    case 'int':
                    case 'string':
                    case 'float':
                      return params()[name]
                    case 'object':
                    case 'array':
                      return JSON.stringify(params()[name])
                  }
                })()}
                onChange={e => {
                  setParams(params => ({
                    ...params,
                    [name]: (() => {
                      switch (type) {
                        case 'string':
                          return e.target.value
                        case 'int':
                          return Number.parseInt(e.target.value)
                        case 'float':
                          return Number.parseFloat(e.target.value)
                        case 'array':
                        case 'object':
                          return JSON.parse(e.target.value)
                      }
                    })(),
                  }))
                }}
              />
            </div>
          )}
        </For>
        <button
          onClick={async () => {
            try {
              const res = await fetch(
                apiTarget() ? new URL(props.path, apiTarget()) : props.path,
                {
                  method: 'POST',
                  body: JSON.stringify(params()),
                },
              )
              setResponse(await res.json())
            } catch (err) {
              console.log(apiTarget())
              console.log(err)
            }
          }}
        >
          test
        </button>
      </div>
      <div
        style={{
          display: response() ? undefined : 'none',
        }}
      >
        {JSON.stringify(response())}
      </div>
    </div>
  )
}
