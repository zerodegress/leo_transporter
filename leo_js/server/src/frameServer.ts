import { msgs } from '@leojs/utils'
import NodeHandle from 'rosnodejs/dist/lib/NodeHandle'
import { allNodes, lookupTransform } from './tf.ts'

export const createFrameServer = (
  nh: NodeHandle,
): {
  on(
    event: 'frames',
    callback: (frame: (readonly [string, msgs.Transform])[]) => void,
  ): number
  clear(id: number): void
} => {
  let msgs: msgs.TransformStamped[] = []
  const framesListeners: (
    | ((frames: (readonly [string, msgs.Transform])[]) => void)
    | undefined
  )[] = []

  const onMsgs = (msgs: msgs.TransformStamped[]) => {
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
    (msg: msgs.TFMessage) => {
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
        }, [] as msgs.TransformStamped[])
    },
    {
      queueSize: 10,
    },
  )
  nh.subscribe(
    '/tf_static',
    'tf2_msgs/TFMessage',
    (msg: msgs.TFMessage) => {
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
