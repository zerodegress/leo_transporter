import { OccupancyGrid } from '../api/msgs'

export type WsPath = '/ws/map'

type SelectDataByPath<Path extends WsPath> = Path extends '/ws/map'
  ? OccupancyGrid
  : never

export const createWebSocket = <Path extends WsPath>(
  path: Path,
  callback: (data: SelectDataByPath<Path>) => void,
): WebSocket => {
  const ws = new WebSocket(path)
  ws.addEventListener('open', () => {
    console.log('ws established!')
  })
  switch (path) {
    case '/ws/map':
      ws.addEventListener('message', ev => {
        console.log('recv')
        ;(ev.data as unknown as Blob).text().then(data => {
          callback(JSON.parse(data))
        })
      })
      break
  }
  return ws
}
