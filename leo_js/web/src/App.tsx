import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import './App.css'
import { fetchMap } from './api'
import { createWebSocket } from './ws'
import { OccupancyGrid } from './api/msgs'

const renderMap = (map: OccupancyGrid, canvas: HTMLCanvasElement) => {
  const grid: number[][] = []
        for (let i = 0; i < map.info.height; i++) {
          grid.push(
            map.data.slice(
              0 + i * map.info.width,
              map.info.width + i * map.info.width,
            ),
          )
        }
        const ctx = canvas.getContext('2d')
        if(!ctx) {
          return
        }      
        canvas.width = map.info.width
        canvas.height = map.info.height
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
            ctx.fillRect(x, y, 1, 1)
          }),
        )
}

const App = () => {
  const [canvas, setCanvas] = createSignal(undefined as HTMLCanvasElement | undefined)
  const [cache, setCache] = createSignal([] as OccupancyGrid[])

  createEffect(() => {
    const cach = cache()
    const canva = canvas()
    if(!canva) {
      return
    }
    while(cach.length > 0) {
      const map = cach.shift()!
      renderMap(map, canva)
    }
  })

  const mapSocket = createWebSocket('/ws/map', map => {
    const canva = canvas()
    if(!canva) {
      setCache(prev => [...prev, map])
      return
    }
    renderMap(map, canva)
  })
  
  onCleanup(() => {
    mapSocket.close()
  })

  return (
    <>
      <canvas ref={el => {
        setCanvas(el)
      }} />
    </>
  )
}

export default App
