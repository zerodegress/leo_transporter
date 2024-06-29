export const createWebSocket = <Path extends string, Data>(
  path: Path,
  callback: (data: Data) => void,
): WebSocket => {
  const ws = new WebSocket(path)
  ws.addEventListener('open', () => {
    console.log('ws established!')
  })
  ws.addEventListener('message', ev => {
    ;(ev.data as unknown as Blob).text().then(data => {
      callback(JSON.parse(data))
    })
  })
  return ws
}
