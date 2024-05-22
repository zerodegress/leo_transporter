import { OccupancyGrid, TFMessage } from '../api/msgs'

export type WsPath = '/ws/ros/topic/map' | '/ws/ros/topic/tf'

type SelectDataByPath<Path extends WsPath> = Path extends '/ws/ros/topic/map'
  ? OccupancyGrid
  : Path extends '/ws/ros/topic/tf'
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
    case '/ws/ros/topic/map':
      ws.addEventListener('message', ev => {
        ;(ev.data as unknown as Blob).text().then(data => {
          callback(JSON.parse(data))
        })
      })
      break
    case '/ws/ros/topic/tf':
      ws.addEventListener('message', ev => {
        ;(ev.data as unknown as Blob).text().then(data => {
          callback(JSON.parse(data))
        })
      })
  }
  return ws
}
