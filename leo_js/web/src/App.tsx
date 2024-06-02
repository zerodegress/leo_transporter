import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
} from 'solid-js'
import './App.css'
import { createWebSocket } from './ws'
import { OccupancyGrid, Point, Transform } from './api/msgs'

const renderMap = (
  canvas: HTMLCanvasElement,
  map: OccupancyGrid,
  options?: {
    width?: number
    height?: number
    scale?: number
    offset?: {
      x: number
      y: number
    }
    mapCache?: number[][]
  },
) => {
  const scale = options?.scale || 1
  const offset = options?.offset || {
    x: 0,
    y: 0,
  }
  const grid =
    options?.mapCache ||
    (() => {
      const grid: number[][] = []
      for (let i = 0; i < map.info.height; i++) {
        grid.push(
          map.data.slice(
            0 + i * map.info.width,
            map.info.width + i * map.info.width,
          ),
        )
      }
      return grid
    })()
  canvas.width = options?.width || map.info.width * scale
  canvas.height = options?.height || map.info.height * scale
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('cannot get context from Canvas')
  }
  grid.forEach((row, y) =>
    row.forEach((col, x) => {
      let color
      if (col == -1) {
        color = 'gray'
      } else if (col > 0) {
        color = 'black'
      } else {
        color = 'white'
      }
      ctx.fillStyle = color
      ctx.fillRect(x * scale + offset.x, y * scale + offset.y, scale, scale)
    }),
  )
}

const renderPoint = (
  canvas: HTMLCanvasElement,
  map: OccupancyGrid,
  point: Point,
  options?: {
    offset?: {
      x: number
      y: number
    }
    style?: string
    size?: number
    scale?: number
  },
) => {
  const size = options?.size || 2
  const scale = options?.scale || 1
  const style = options?.style || 'green'
  const {
    position: { x: ox, y: oy },
  } = map.info.origin
  const offset = options?.offset || {
    x: 0,
    y: 0,
  }
  const resolution = map.info.resolution
  const [x, y] = [
    Math.floor((point.x - ox) / resolution) * scale,
    Math.ceil((point.y - oy) / resolution) * scale,
  ]
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('cannot get context from Canvas')
  }
  ctx.beginPath()
  ctx.arc(x + offset.x, y + offset.y, size * scale, 0, 2 * Math.PI)
  ctx.fillStyle = style
  ctx.fill()
}

const App = () => {
  const [canvas, setCanvas] = createSignal(
    new Promise<HTMLCanvasElement>(() => {}),
  )
  const [map, setMap] = createSignal(undefined as OccupancyGrid | undefined)
  const [timer, setTimer] = createSignal(0)
  const [frames, setFrames] = createSignal([] as [string, Transform][])
  const [canvasPosX, setCanvasPosX] = createSignal(0)
  const [canvasPosY, setCanvasPosY] = createSignal(0)
  const [mouseDown, setMouseDown] = createSignal(false)
  const [lastMouseX, setLastMouseX] = createSignal(0)
  const [lastMouseY, setLastMouseY] = createSignal(0)
  const mapCache = createMemo(() => {
    const ma = map()
    if (!ma) {
      return
    }
    const grid: number[][] = []
    for (let i = 0; i < ma.info.height; i++) {
      grid.push(
        ma.data.slice(0 + i * ma.info.width, ma.info.width + i * ma.info.width),
      )
    }
    return grid
  })

  const timerLoop = setInterval(() => {
    if (timer() > 0) {
      setTimer(prev => prev - 0.01)
    }
  }, 10)

  const mapSocket = createWebSocket('/ws/ros/topic/map', map => {
    setMap(map)
  })

  const framesSocket = createWebSocket('/ws/frames', frames => {
    setFrames(frames)
  })

  createEffect(async () => {
    if (timer() > 0) {
      return
    }
    setTimer(1)
    const m = map()
    const nframes = frames()
    const canva = await canvas()
    if (m) {
      renderMap(canva, m, {
        scale: 2,
        width: window.innerWidth / 2,
        height: window.innerHeight * 0.8,
        offset: {
          x: canvasPosX(),
          y: canvasPosY(),
        },
        mapCache: mapCache(),
      })
    }
    nframes
      .filter(x => x[0] == 'base_link')
      .forEach(([n, f]) => {
        if (m) {
          renderMap(canva, m, {
            scale: 2,
            width: window.innerWidth / 2,
            height: window.innerHeight * 0.8,
            offset: {
              x: canvasPosX(),
              y: canvasPosY(),
            },
            mapCache: mapCache(),
          })
          renderPoint(canva, m, f.translation, {
            style: 'green',
            scale: 2,
            offset: {
              x: canvasPosX(),
              y: canvasPosY(),
            },
          })
        }
      })
  })

  onCleanup(() => {
    mapSocket.close()
    framesSocket.close()
    clearInterval(timerLoop)
  })

  return (
    <div
      style={{
        display: 'flex',
        'flex-direction': 'row',
        width: '100%',
        height: '100%',
      }}
    >
      <div
        style={{
          flex: 1,
        }}
      >
        <canvas
          ref={el => {
            setCanvas(Promise.resolve(el))
          }}
          onMouseDown={e => {
            setMouseDown(true)
            setLastMouseX(e.clientX)
            setLastMouseY(e.clientY)
          }}
          onMouseMove={e => {
            if (mouseDown()) {
              setCanvasPosX(prev => prev + e.clientX - lastMouseX())
              setCanvasPosY(prev => prev + e.clientY - lastMouseY())
              setLastMouseX(e.clientX)
              setLastMouseY(e.clientY)
            }
          }}
          onMouseUp={() => {
            setMouseDown(false)
          }}
          onMouseLeave={() => {
            setMouseDown(false)
          }}
        />
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          'flex-direction': 'column',
          margin: '2px',
          background: 'white',
        }}
      >
        <For each={frames()}>
          {([n, t], index) =>
            ['base_link'].includes(n) ? (
              <div
                style={{
                  color: n == 'base_link' ? 'green' : '',
                }}
              >
                {n}
              </div>
            ) : (
              <></>
            )
          }
        </For>
      </div>
    </div>
  )
}

export default App
