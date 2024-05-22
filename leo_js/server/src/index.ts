import Rosnodejs from 'rosnodejs'
import http from 'http'
import fs from 'fs'
import { OccupancyGrid } from './msgs'
import { server, server as WebSocketServer } from 'websocket'
import 'core-js/features/url'
import 'core-js/features/url-search-params'

const data = {
  map: null as OccupancyGrid | null,
}

Rosnodejs.initNode('leojs_server', { onTheFly: true, anonymous: true }).then(
  async () => {
    const nh = Rosnodejs.nh
    const topicInfo = await nh.getTopicTypes()
    const webServer = http.createServer((req, res) => {
      if (req.url == '/api/map') {
        res.writeHead(200, { 'Content-Type': 'application/json' })
        return res.end(
          data.map
            ? JSON.stringify({
                status: 'ok',
                data: data.map,
              })
            : JSON.stringify({
                status: 'err',
                msg: 'not prepared',
              }),
        )
      } else if (req.url == '/web' || req.url == '/') {
        res.writeHead(302, { Location: '/index.html' })
        return res.end()
      } else {
        const url = new URL(`file://${req.url}`)
        const _pat = url.pathname
        const pat = _pat.replace(/^\//, './')
        if (fs.existsSync(pat)) {
          if (pat.endsWith('.js')) {
            res.writeHead(200, { 'Content-Type': 'text/javascript' })
          } else if (pat.endsWith('.html')) {
            res.writeHead(200, { 'Content-Type': 'text/html' })
          }
          return res.end(fs.readFileSync(pat))
        } else {
          res.writeHead(404)
          return res.end(`Not Found ${pat}`)
        }
      }
    })
    webServer.listen(8080, '0.0.0.0', () => {
      console.log('web server up')
    })
    const wsServer = new WebSocketServer({
      httpServer: webServer,
      autoAcceptConnections: false,
      fragmentOutgoingMessages: false,
    })
    wsServer.addListener('request', req => {
      if (!req.httpRequest.url) {
        return req.reject()
      }
      if (req.httpRequest.url.startsWith('/ws/topic/')) {
        const matches = /^\/ws\/topic\/([^/]+)$/.exec(req.httpRequest.url)
        if (!matches) {
          return req.reject()
        }
        const topic = '/' + matches[1].trim().replace(/^\/+/, '')
        const type = topicInfo.topics.find(top => top.name == topic)?.type
        if (!type) {
          return req.reject()
        }
        const conn = req.accept(null, req.origin)
        const sub = nh.subscribe(topic, type, msg => {
          conn.sendBytes(new Buffer(JSON.stringify(msg)))
        })

        conn.addListener('close', () => {
          sub.shutdown()
        })
      } else {
        return req.reject()
      }
    })
  },
)
