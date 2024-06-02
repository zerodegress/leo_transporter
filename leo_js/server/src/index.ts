import Rosnodejs from 'rosnodejs'
import http from 'http'
import fs from 'fs'
import {
  OccupancyGrid,
  Point,
  TFMessage,
  Transform,
  TransformStamped,
} from './msgs'
import { server, server as WebSocketServer } from 'websocket'
import 'core-js/features/url'
import 'core-js/features/url-search-params'
import NodeHandle from 'rosnodejs/dist/lib/NodeHandle'
import { allNodes, lookupTransform } from './tf.ts'

const createFrameServer = (
  nh: NodeHandle,
): {
  on(
    event: 'frames',
    callback: (frame: (readonly [string, Transform])[]) => void,
  ): number
  clear(id: number): void
} => {
  let msgs: TransformStamped[] = []
  const framesListeners: (
    | ((frames: (readonly [string, Transform])[]) => void)
    | undefined
  )[] = []

  const onMsgs = (msgs: TransformStamped[]) => {
    const frames = allNodes(msgs).filter(x => x != 'map')
    const frameAndTransforms = frames
      .map(frame => {
        try {
          const trans = lookupTransform(msgs, frame, 'map')
          return [frame, trans] as const
        } catch {
          return undefined
        }
      })
      .filter(x => x != undefined)
    framesListeners.forEach(l => l?.(frameAndTransforms))
  }

  setInterval(() => {
    onMsgs(msgs)
  }, 1000)

  nh.subscribe(
    '/tf',
    'tf2_msgs/TFMessage',
    (msg: TFMessage) => {
      const nMsgs = msg.transforms.map(t => ({
        ...t,
        header: {
          ...t.header,
          frame_id: t.header.frame_id.replace(/^\/+/, ''),
        },
        child_frame_id: t.child_frame_id.replace(/^\/+/, ''),
      }))
      msgs = msgs
        .filter(
          t =>
            !nMsgs.some(
              nt =>
                nt.header.frame_id == t.header.frame_id &&
                nt.child_frame_id == t.child_frame_id,
            ),
        )
        .concat(nMsgs)
        .reduce((pre, cur) => {
          return pre.some(
            t =>
              t.child_frame_id == cur.child_frame_id &&
              t.header.frame_id == cur.header.frame_id,
          )
            ? pre
            : [...pre, cur]
        }, [] as TransformStamped[])
    },
    {
      queueSize: 10,
    },
  )
  nh.subscribe(
    '/tf_static',
    'tf2_msgs/TFMessage',
    (msg: TFMessage) => {
      const nMsgs = msg.transforms.map(t => ({
        ...t,
        header: {
          ...t.header,
          frame_id: t.header.frame_id.replace(/^\/+/, ''),
        },
        child_frame_id: t.child_frame_id.replace(/^\/+/, ''),
      }))
      msgs = msgs
        .filter(
          t =>
            !nMsgs.some(
              nt =>
                nt.header.frame_id == t.header.frame_id &&
                nt.child_frame_id == t.child_frame_id,
            ),
        )
        .concat(nMsgs)
    },
    {
      queueSize: 10,
    },
  )
  return {
    on(event: 'frames', callback) {
      switch (event) {
        case 'frames':
          framesListeners.push(callback)
          return framesListeners.length - 1
      }
    },
    clear(id) {
      framesListeners[id] = undefined
    },
  }
}

Rosnodejs.initNode('leojs_server', { onTheFly: true, anonymous: true }).then(
  async () => {
    const nh = Rosnodejs.nh
    const frameServer = createFrameServer(nh)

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
                  res.end(
                    JSON.stringify({
                      status: 'ok',
                      result: result,
                    }),
                  )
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
    webServer.listen(5679, '0.0.0.0', () => {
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
        const cache: OccupancyGrid[] = []
        const timerLoop = setInterval(() => {
          while (true) {
            const c = cache.pop()
            if (!c) {
              break
            }
            conn.sendBytes(new Buffer(JSON.stringify(c)))
          }
        }, 1000)
        const sub = nh.subscribe(
          topic,
          type,
          msg => {
            cache.push(msg as OccupancyGrid)
          },
          {
            queueSize: 10,
          },
        )
        console.log(`subscribed ${topic}`)

        conn.addListener('close', () => {
          sub.shutdown()
          clearInterval(timerLoop)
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
    })
  },
)
