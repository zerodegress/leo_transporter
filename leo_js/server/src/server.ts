import Rosnodejs from 'rosnodejs'
import http from 'http'

import { server as WebSocketServer } from 'websocket'
import { createFrameServer } from './frameServer.ts'

const webvfs = __WEBVFS__

export const createServer = (options: { proxy?: string }) => {
  Rosnodejs.initNode('leojs_server', { onTheFly: true, anonymous: true }).then(
    async () => {
      try {
        const nh = Rosnodejs.nh
        const frameServer = createFrameServer(nh)

        const webServer = http.createServer((req, res) => {
          try {
            if (!req.method) {
              res.writeHead(404)
              return res.end('NO METHOD SPECIFIED')
            }
            switch (req.method.toUpperCase()) {
              case 'GET': {
                if (!req.url) {
                  res.writeHead(404)
                  return res.end('NO GET URL SPECIFIED')
                }
                const url = new URL(req.url, 'http://0.0.0.0')
                switch (url.pathname) {
                  case '/':
                  case '/web':
                    res.writeHead(302, { Location: '/index.html' })
                    return res.end()
                  default: {
                    if (options.proxy) {
                      return fetch(new URL(url.pathname, options.proxy), {
                        method: req.method,
                        headers: Object.fromEntries(
                          Object.entries(req.headers)
                            .map(([k, v]) =>
                              v instanceof Array
                                ? ([k, v.join(';')] as const)
                                : ([k, v] as const),
                            )
                            .filter(([, v]) => v) as [string, string][],
                        ),
                      }).then(rres => {
                        res.writeHead(rres.status)
                        rres.headers.forEach((v, k) => {
                          res.setHeader(k, v)
                        })
                        return res.end(rres.body)
                      })
                    } else if (url.pathname in webvfs) {
                      if (url.pathname.endsWith('.js')) {
                        res.writeHead(200, {
                          'Content-Type': 'text/javascript',
                        })
                      } else if (url.pathname.endsWith('.html')) {
                        res.writeHead(200, { 'Content-Type': 'text/html' })
                      } else if (url.pathname.endsWith('.css')) {
                        res.writeHead(200, { 'Content-Type': 'text/css' })
                      }
                      return res.end(webvfs[url.pathname])
                    } else {
                      res.writeHead(404)
                      return res.end(`Not Found ${url.pathname}`)
                    }
                  }
                }
              }
              case 'POST': {
                if (!req.url) {
                  res.writeHead(404)
                  return res.end('NO POST URL SPECIFIED')
                }
                const url = new URL(req.url, 'http://0.0.0.0')
                switch (url.pathname) {
                  case '/api/ros/call': {
                    let data = ''
                    req.on('data', (chunk: string) => {
                      data += chunk.toString()
                    })
                    req.on('end', () => {
                      try {
                        const {
                          path,
                          type,
                          params,
                        }: {
                          path: string
                          type: string
                          params: Record<string, unknown>
                        } = JSON.parse(data)
                        const client = nh.serviceClient(path, type)
                        client.call(params).then((result: unknown) => {
                          res.end(
                            JSON.stringify({
                              status: 'ok',
                              result: result,
                            }),
                          )
                          client.shutdown()
                        })
                      } catch (err) {
                        res.end(
                          JSON.stringify({
                            status: 'err',
                            msg: `${err}`,
                          }),
                        )
                        console.error(err)
                      }
                    })
                    break
                  }
                  case '/api/ros/publish': {
                    let data = ''
                    req.on('data', (chunk: Blob) => {
                      data += chunk.toString()
                    })
                    req.on('end', () => {
                      try {
                        const {
                          path,
                          type,
                          msg,
                        }: {
                          path: string
                          type: string
                          msg: Record<string, unknown>
                        } = JSON.parse(data)
                        const publisher = nh.advertise(path, type)
                        console.log('publishing')
                        publisher.publish(msg)
                        res.end(
                          JSON.stringify({
                            status: 'ok',
                          }),
                        )
                        setTimeout(() => {
                          publisher.shutdown()
                        }, 5000)
                      } catch (err) {
                        res.end(
                          JSON.stringify({
                            status: 'err',
                            msg: `${err}`,
                          }),
                        )
                        console.error(err)
                      }
                    })
                    break
                  }
                  default:
                    res.writeHead(404)
                    return res.end(`URL '${req.url}' NOT FOUND`)
                }
                break
              }
              default:
                res.writeHead(404)
                return res.end(`METHOD '${req.method}' NOT ALLOWED`)
            }
          } catch (err) {
            res.writeHead(500)
            res.end(`${err}`)
            console.error(err)
            return
          }
        })
        webServer.listen(5679, '0.0.0.0', () => {
          console.info('web server up')
        })
        const wsServer = new WebSocketServer({
          httpServer: webServer,
          autoAcceptConnections: false,
          fragmentOutgoingMessages: false,
        })
        wsServer.addListener('request', req => {
          try {
            if (!req.httpRequest.url) {
              return req.reject()
            }
            if (req.httpRequest.url.startsWith('/ws/ros/topic/')) {
              const url = new URL(req.httpRequest.url, 'http://127.0.0.1')
              let searchParams = url.searchParams
              if (!searchParams.has('type')) {
                return req.reject()
              }
              const type = searchParams.get('type')!
              console.log(type)
              const matches = /\/ws\/ros\/topic\/(.+)$/.exec(url.pathname)
              if (!matches) {
                return req.reject()
              }
              const topic = '/' + matches[1].trim().replace(/^\/+/, '')
              const conn = req.accept(null, req.origin)
              const sub = nh.subscribe(topic, type, msg => {
                conn.sendBytes(new Buffer(JSON.stringify(msg)))
              })
              console.info(`subscribed ${topic}`)

              conn.addListener('close', () => {
                sub.shutdown()
              })
            } else if (req.httpRequest.url == '/ws/frames') {
              const conn = req.accept(null, req.origin)
              const id = frameServer.on('frames', frames => {
                conn.sendBytes(new Buffer(JSON.stringify(frames)))
              })

              conn.addListener('close', () => {
                frameServer.clear(id)
              })
            } else {
              return req.reject()
            }
          } catch (err) {
            console.error(err)
          }
        })
      } catch (err) {
        console.error(err)
      }
    },
  )
}
