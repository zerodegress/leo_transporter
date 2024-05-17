import Rosnodejs from 'rosnodejs'
import net from 'net'

Rosnodejs.initNode('leo_bridge', { onTheFly: true, anonymous: true }).then(
  () => {
    const server = net.createServer()
    server.addListener('connection', socket => {
      socket.write(new Buffer('hello world'))
      socket.end()
    })
    server.listen(8080, '0.0.0.0', () => {
      console.log('leo_bridge started.')
    })
  },
)
