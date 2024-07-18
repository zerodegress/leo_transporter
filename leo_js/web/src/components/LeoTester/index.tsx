import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import styles from './index.module.less'
import { drawMapWithCanvas } from './canvas'
import { msgs } from '@leojs/utils'
import {
  convertMapPosToRealPos,
  convertRealPosToMapPos,
  lookupTransformFromBufs,
} from './transform'
import { OccupancyGrid, TFMessage } from '../../../../utils/src/msgs'
import RosLib from 'roslib'
import { CameraTester } from './CameraTester'

export const LeoTester = () => {
  const [ros, setRos] = createSignal<RosLib.Ros | undefined>(undefined)
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement | undefined>(
    undefined,
  )
  const [tfMessage, setTfMessage] = createSignal<msgs.TFMessage | undefined>(
    undefined,
  )
  const [mapSub, setMapSub] = createSignal<RosLib.Topic | undefined>(undefined)
  const [tfStaticSub, setTfStaticSub] = createSignal<RosLib.Topic | undefined>(
    undefined,
  )
  const [tfSub, setTfSub] = createSignal<RosLib.Topic | undefined>(undefined)
  const [map, setMap] = createSignal<msgs.OccupancyGrid | undefined>()
  const [scale, setScale] = createSignal(1.0)
  const [offset, setOffset] = createSignal({
    x: 0,
    y: 0,
  })
  const [mousePos, setMousePos] = createSignal({
    x: 0,
    y: 0,
  })
  const realPos = createMemo(() => {
    const map_ = map()
    if (!map_) {
      return {
        x: 0,
        y: 0,
      }
    }

    const { x, y } = mousePos()
    const { x: ox, y: oy } = offset()
    const scale_ = scale()
    const [px, py] = [(x - ox) * scale_, (y - oy) * scale_]
    return convertMapPosToRealPos(
      {
        x: px,
        y: py,
      },
      {
        resolution: map_.info.resolution,
        origin: {
          x: map_.info.origin.position.x,
          y: map_.info.origin.position.y,
        },
      },
    )
  })
  const baseLinkPos = createMemo(() => {
    const tfMessage_ = tfMessage()
    if (!tfMessage_) {
      return {
        x: 0,
        y: 0,
      }
    }
    try {
      const transform = lookupTransformFromBufs(
        tfMessage_,
        '/base_link',
        '/map',
      )
      return {
        x: transform.translation.x as number,
        y: transform.translation.y as number,
      }
    } catch (err) {
      return {
        x: 0,
        y: 0,
      }
    }
  })

  onCleanup(() => {
    const mapSub_ = mapSub()
    if (mapSub_) {
      mapSub_.unsubscribe()
    }
    const tfSub_ = tfSub()
    if (tfSub_) {
      tfSub_.unsubscribe()
    }
    const tfStaticSub_ = tfStaticSub()
    if (tfStaticSub_) {
      tfStaticSub_.unsubscribe()
    }
    const ros_ = ros()
    if (ros_) {
      ros_.close()
    }
  })

  createEffect(() => {
    const canvas_ = canvas()
    const map_ = map()
    const baseLinkPos_ = baseLinkPos()
    const offset_ = offset()
    const scale_ = scale()
    if (!canvas_ || !map_) {
      return
    }
    drawMapWithCanvas(canvas_, new Uint8Array(map_.data), {
      width: map_.info.width,
      height: map_.info.height,
      offset: offset(),
      scale: scale(),
    })
    const ctx = canvas_.getContext('2d')
    if (!ctx) {
      return
    }
    const { x: px, y: py } = convertRealPosToMapPos(baseLinkPos_, {
      resolution: map_.info.resolution,
      origin: {
        x: map_.info.origin.position.x,
        y: map_.info.origin.position.y,
      },
    })
    ctx.fillStyle = 'green'
    ctx.fillRect(
      (px - 2) * scale_ + offset_.x,
      (py - 2) * scale_ + offset_.y,
      4,
      4,
    )
  })

  return (
    <div class={styles['leo-tester']}>
      <button
        onclick={() => {
          const ros = new RosLib.Ros({
            url: '/ws',
          })
          setRos(ros)
          const mapSub = new RosLib.Topic({
            ros,
            name: '/map',
            messageType: 'nav_msgs/OccupancyGrid',
          })
          mapSub.subscribe(msg => {
            console.log(msg)
            setMap(Object.assign({}, msg) as OccupancyGrid)
          })
          setMapSub(prev => {
            if (prev) {
              prev.unsubscribe()
            }
            return mapSub
          })

          const setTfCallbackGen =
            (transforms: msgs.TFMessage) => (prev: TFMessage | undefined) => {
              const nTransforms = transforms.transforms.map(transform => ({
                ...transform,
                header: {
                  ...transform.header,
                  frame_id: (() => {
                    if (!transform.header.frame_id.startsWith('/')) {
                      return '/' + transform.header.frame_id
                    } else {
                      return transform.header.frame_id
                    }
                  })(),
                },
                child_frame_id: (() => {
                  if (!transform.child_frame_id.startsWith('/')) {
                    return '/' + transform.child_frame_id
                  } else {
                    return transform.child_frame_id
                  }
                })(),
              }))
              return {
                transforms: [
                  ...(prev?.transforms.filter(
                    transform =>
                      !nTransforms.some(
                        nTransform =>
                          nTransform.child_frame_id ==
                            transform.child_frame_id &&
                          nTransform.header.frame_id ==
                            transform.header.frame_id,
                      ),
                  ) || []),
                  ...nTransforms,
                ],
              }
            }

          const tfSub = new RosLib.Topic({
            ros,
            name: '/tf',
            messageType: 'tf2_msgs/TFMessage',
          })
          tfSub.subscribe(msg => {
            setTfMessage(
              setTfCallbackGen(Object.assign({}, msg) as msgs.TFMessage),
            )
          })
          setTfSub(prev => {
            if (prev) {
              prev.unsubscribe()
            }
            return tfSub
          })

          const tfStaticSub = new RosLib.Topic({
            ros,
            name: '/tf_static',
            messageType: 'tf2_msgs/TFMessage',
          })
          tfStaticSub.subscribe(msg => {
            setTfMessage(
              setTfCallbackGen(Object.assign({}, msg) as msgs.TFMessage),
            )
          })
          setTfStaticSub(prev => {
            if (prev) {
              prev.unsubscribe()
            }
            return tfStaticSub
          })
        }}
      >
        Connect
      </button>
      <button
        onclick={() => {
          const mapSub_ = mapSub()
          if (mapSub_) {
            mapSub_.unsubscribe()
          }
          const tfSub_ = tfSub()
          if (tfSub_) {
            tfSub_.unsubscribe()
          }
          const tfStaticSub_ = tfStaticSub()
          if (tfStaticSub_) {
            tfStaticSub_.unsubscribe()
          }
        }}
      >
        Disconnect
      </button>
      <CameraTester ros={ros()} />
      <div class={styles['leo-tester-field']}>
        <div>scale</div>
        <input
          onChange={e => {
            try {
              setScale(Number.parseFloat(e.target.value))
            } catch {}
          }}
          value={1.0}
        />
      </div>
      <div class={styles['leo-tester-field']}>
        <div>offset</div>
        <input
          onChange={e => {
            try {
              setOffset(prev => ({
                ...prev,
                x: Number.parseFloat(e.target.value),
              }))
            } catch {}
          }}
          value={0.0}
        />
        <input
          onChange={e => {
            try {
              setOffset(prev => ({
                ...prev,
                y: Number.parseFloat(e.target.value),
              }))
            } catch {}
          }}
          value={0.0}
        />
      </div>
      <div>
        <div>
          x: {realPos().x}, y: {realPos().y}, base_link x: {baseLinkPos().x}, y:{' '}
          {baseLinkPos().y}
        </div>
      </div>
      <canvas
        width={1000}
        height={1000}
        ref={canvas => setCanvas(canvas)}
        onMouseMove={ev => {
          const canvas = ev.target as HTMLCanvasElement
          setMousePos({
            x: ev.offsetX * (canvas.width / canvas.clientWidth),
            y: ev.offsetY * (canvas.height / canvas.clientHeight),
          })
        }}
        onClick={_ev => {
          console.log('az')
          const realPos_ = realPos()
          const map_ = map()
          if (!map_) {
            return
          }
          console.log(realPos_)

          const ros_ = ros()

          if (!ros_) {
            return
          }

          const top = new RosLib.Topic({
            ros: ros_,
            name: '/move_base_simple/goal',
            messageType: 'geometry_msgs/PoseStamped',
          })

          top.publish(
            new RosLib.Message({
              header: {
                seq: 0,
                stamp: {
                  secs: 0,
                  nsecs: 0,
                },
                frame_id: '/map',
              },
              pose: {
                position: {
                  x: realPos_.x,
                  y: realPos_.y,
                  z: map_.info.origin.position.z,
                },
                orientation: map_.info.origin.orientation,
              },
            } as msgs.PoseStamped),
          )
        }}
      />
    </div>
  )
}
