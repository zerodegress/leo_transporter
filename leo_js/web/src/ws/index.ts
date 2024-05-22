import { OccupancyGrid, TFMessage } from '../api/msgs'

export type WsPath = '/ws/topic/map' | '/ws/topic/tf'

type SelectDataByPath<Path extends WsPath> = Path extends '/ws/topic/map'
  ? OccupancyGrid
  : Path extends '/ws/topic/tf'
    ? TFMessage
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
    case '/ws/topic/map':
      ws.addEventListener('message', ev => {
        console.log('recv')
        ;(ev.data as unknown as Blob).text().then(data => {
          callback(JSON.parse(data))
        })
      })
      break
    case '/ws/topic/tf':
      ws.addEventListener('message', ev => {
        console.log('recv')
        ;(ev.data as unknown as Blob).text().then(data => {
          callback(JSON.parse(data))
        })
      })
  }
  return ws
}
