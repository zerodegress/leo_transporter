import { msgs } from '@leojs/utils'
import {
  connection as WebSocketConnection,
  client as WebsocketClient,
} from 'websocket'

export type LeoResponse<Res> =
  | {
      status: 'ok'
      result: Res
    }
  | {
      status: 'err'
      msg: string
    }

export const createLeo = (
  server:
    | {
        type: 'remote'
        addr: string
        port: number
      }
    | {
        type: 'web'
      },
) => {
  const urlBase = `${server.type === 'remote' ? `http://${server.addr}:${server.port}` : ''}`
  return {
    ros: {
      publish: async (
        path: string,
        type: string,
        msg: Record<string, unknown>,
      ) => {
        const res = await fetch(`${urlBase}/api/ros/publish`, {
          method: 'POST',
          body: JSON.stringify({
            path,
            type,
            msg,
          }),
        })
        const response: LeoResponse<undefined> = await res.json()
        return response
      },
      call: async (
        path: string,
        type: string,
        params: Record<string, unknown>,
      ) => {
        const res = await fetch(`${urlBase}/api/ros/call`, {
          method: 'POST',
          body: JSON.stringify({
            path,
            type,
            params,
          }),
        })
        const response: LeoResponse<unknown> = await res.json()
        return response
      },
      listenTopic: async (
        topic: string,
        type: string,
        onMessage: (msg: Record<string, unknown>) => void,
      ) => {
        const client = new WebsocketClient()
        let shutdownFlag = false
        let thatConn: WebSocketConnection | undefined = undefined

        client.on('connect', conn => {
          if (shutdownFlag) {
            return conn.close()
          }
          thatConn = conn
          conn.on('message', data => {
            switch (data.type) {
              case 'utf8': {
                const msg: Record<string, unknown> = JSON.parse(data.utf8Data)
                onMessage(msg)
                return
              }
              case 'binary': {
                const msg: Record<string, unknown> = JSON.parse(
                  data.binaryData.toString(),
                )
                onMessage(msg)
                return
              }
            }
          })
        })
        client.connect(
          `${urlBase}/ws/ros/topic/${topic}?${new URLSearchParams({ type })}`,
        )
        return {
          shutdown: async () => {
            if (!thatConn) {
              shutdownFlag = true
            } else {
              thatConn.close()
            }
          },
        }
      },
    },
    listenFrames: async (
      onMessage: (msg: [string, msgs.Transform][]) => void,
    ) => {
      const client = new WebsocketClient()
      let shutdownFlag = false
      let thatConn: WebSocketConnection | undefined = undefined

      client.on('connect', conn => {
        if (shutdownFlag) {
          return conn.close()
        }
        thatConn = conn
        conn.on('message', data => {
          switch (data.type) {
            case 'utf8': {
              const msg: [string, msgs.Transform][] = JSON.parse(data.utf8Data)
              onMessage(msg)
              return
            }
            case 'binary': {
              const msg: [string, msgs.Transform][] = JSON.parse(
                data.binaryData.toString(),
              )
              onMessage(msg)
              return
            }
          }
        })
      })
      client.connect(`${urlBase}/ws/frames`)
      return {
        shutdown: async () => {
          if (!thatConn) {
            shutdownFlag = true
          } else {
            thatConn.close()
          }
        },
      }
    },
  }
}
