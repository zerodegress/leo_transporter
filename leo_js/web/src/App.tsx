import './App.css'
import { createLeo } from '@leojs/client'
import { ApiTester } from './components'
import { createSignal } from 'solid-js'
import { createMemo } from 'solid-js'
import { createEffect } from 'solid-js'
import { WsTester } from './components/WsTester'

const App = () => {
  const [apiTarget, setApiTarget] = createSignal<{
    addr: string
    port: number | undefined
  }>({
    addr: '',
    port: undefined,
  })

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'column',
        'justify-content': 'center',
        width: '80vw',
        margin: 'auto',
      }}
    >
      <ApiTester
        path={'/api/ros/publish'}
        params={[
          {
            name: 'path',
            type: 'string',
          },
          {
            name: 'type',
            type: 'string',
          },
          {
            name: 'msg',
            type: 'object',
          },
        ]}
      />
      <ApiTester
        path={'/api/ros/call'}
        params={[
          {
            name: 'path',
            type: 'string',
          },
          {
            name: 'type',
            type: 'string',
          },
          {
            name: 'params',
            type: 'object',
          },
        ]}
      />
      <WsTester
        path="/ws/ros/topic"
        additionalPath
        searchParams={[{ name: 'type' }]}
      />
      <WsTester path="/ws/frames" />
    </div>
  )
}

export default App
