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
      if (req.method?.toUpperCase() == 'GET') {
        if (!req.url) {
          res.writeHead(404)
          return res.end()
        }
        const url = new URL(req.url, 'http://0.0.0.0')
        switch (url.pathname) {
          case '/':
          case '/web':
            res.writeHead(302, { Location: '/index.html' })
            return res.end()
          default: {
            const pat = url.pathname.replace(/^\//, './')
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
        }
      } else if (req.method?.toUpperCase() == 'POST') {
        if (!req.url) {
          res.writeHead(404)
          return res.end()
        }
        const url = new URL(req.url, 'http://0.0.0.0')
        switch (url.pathname) {
          case '/api/ros/call': {
            let data = ''
            req.on('data', (chunk: string) => {
              data += chunk.toString()
            })
            req.on('end', () => {
              const {
                path,
                type,
                params,
              }: {
                path: string
                type: string
                params: Record<string, unknown>
              } = JSON.parse(data)
              nh.serviceClient(path, type)
                .call(params)
                .then((result: unknown) => {
                  console.log(result)
                  res.end(JSON.stringify(result))
                })
            })
            return
          }
          case '/api/ros/publish': {
            let data = ''
            req.on('data', (chunk: string) => {
              data += chunk.toString()
            })
            req.on('end', () => {
              const {
                path,
                type,
                msg,
              }: {
                path: string
                type: string
                msg: Record<string, unknown>
              } = JSON.parse(data)
              nh.advertise(path, type).publish(msg)
              res.end(
                JSON.stringify({
                  status: 'ok',
                }),
              )
            })
            return
          }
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
      if (req.httpRequest.url.startsWith('/ws/ros/topic/')) {
        const matches = /^\/ws\/ros\/topic\/([^/]+)$/.exec(req.httpRequest.url)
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
