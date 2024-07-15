import { createSignal } from 'solid-js'
import './App.less'
import { ApiTester, LeoTester, WsTester } from './components'

const App = () => {
  const [mode, setMode] = createSignal<'api' | 'leo'>('api')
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
      <button
        onClick={() => {
          setMode(prev => {
            switch (prev) {
              case 'api':
                return 'leo'
              case 'leo':
                return 'api'
            }
          })
        }}
      >
        Switch Mode
      </button>
      {(() => {
        switch (mode()) {
          case 'leo':
            return <LeoTester />
          case 'api':
            return (
              <>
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
              </>
            )
        }
      })()}
    </div>
  )
}

export default App
