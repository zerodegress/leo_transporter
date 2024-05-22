import { createEffect, createSignal, onCleanup, onMount } from 'solid-js'
import './App.css'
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
  const [mapCache, setMapCache] = createSignal([] as OccupancyGrid[])

  createEffect(() => {
    const cach = mapCache()
    const canva = canvas()
    if(!canva) {
      return
    }
    while(cach.length > 0) {
      const map = cach.shift()!
      renderMap(map, canva)
    }
  })

  const mapSocket = createWebSocket('/ws/ros/topic/map', map => {
    const canva = canvas()
    if(!canva) {
      setMapCache(prev => [...prev, map])
      return
    }
    renderMap(map, canva)
  })

  const tfSocket = createWebSocket('/ws/ros/topic/tf', tf => {
    //console.log(tf.transforms[0].header)
  })
  
  onCleanup(() => {
    mapSocket.close()
    tfSocket.close()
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
