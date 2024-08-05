import { InteractEvent } from '@interactjs/types/index'
import { msgs } from '@leojs/utils'
import interact from 'interactjs'
import { createEffect, createMemo, createSignal } from 'solid-js'
import { Vector3 } from 'three'

export type MapMark =
  | {
      type: 'point'
      style: string
      pos: {
        x: number
        y: number
      }
      size?: number
    }
  | {
      type: 'rect'
      style: string
      pos: {
        x: number
        y: number
      }
      rot: number
      width: number
      height: number
    }

export const MapRenderer = (props: {
  map?: msgs.OccupancyGrid
  marks?: MapMark[]
  displayPointedMark?: boolean
  background?: Blob
  onPointerMove?: (pos: { x: number; y: number }) => void
  onClick?: () => void
}) => {
  const [pointedPos, setPointedPos] = createSignal({
    x: 0,
    y: 0,
  })
  const [canvas, setCanvas] = createSignal<HTMLCanvasElement>()
  const [canvasSettings, setCanvasSettings] = createSignal({
    offset: {
      x: 0,
      y: 0,
    },
    scale: 1,
  })

  const mapCanvas = createMemo<HTMLCanvasElement>(prev => {
    const map = props.map
    if (!map) {
      return prev
    }
    console.log('map updated')
    const canvas = document.createElement('canvas')
    canvas.width = map.info.width
    canvas.height = map.info.height
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      return prev
    }
    const imageData = ctx.createImageData(map.info.width, map.info.height)
    const mapData = new Uint8Array(map.data)
    for (let i = 0; i < map.data.length; i++) {
      const grayVal = mapData[i] === 255 ? 100 : mapData[i] === 100 ? 0 : 255
      imageData.data[i * 4] = grayVal
      imageData.data[i * 4 + 1] = grayVal
      imageData.data[i * 4 + 2] = grayVal
      imageData.data[i * 4 + 3] = 255
    }
    ctx.putImageData(imageData, 0, 0)
    return canvas
  }, document.createElement('canvas'))

  createEffect(() => props.onPointerMove?.(pointedPos()))

  createEffect(() => {
    const canvas_ = canvas()
    if (!canvas_) {
      return
    }
    interact(canvas_, {
      styleCursor: false,
    }).draggable({
      listeners: {
        move(ev: InteractEvent) {
          setCanvasSettings(prev => {
            return {
              ...prev,
              offset: {
                x: prev.offset.x + ev.dx,
                y: prev.offset.y + ev.dy,
              },
            }
          })
        },
      },
    })
  })

  createEffect(() => {
    const pointedPos_ = pointedPos()
    if (props.onPointerMove) {
      props.onPointerMove(pointedPos_)
    }
  })

  createEffect(() => {
    const pointedPos_ = pointedPos()

    const canvas_ = canvas()
    if (!canvas_) {
      return
    }

    const { offset, scale } = canvasSettings()

    if (canvas_.width != canvas_.clientWidth) {
      canvas_.width = canvas_.clientWidth
    }
    if (canvas_.height != canvas_.clientHeight) {
      canvas_.height = canvas_.clientHeight
    }

    const ctx = canvas_.getContext('2d')
    if (!ctx) {
      return
    }
    const tmpCanvas = document.createElement('canvas')
    tmpCanvas.width = canvas_.width
    tmpCanvas.height = canvas_.height
    const tmpCtx = tmpCanvas.getContext('2d')
    if (!tmpCtx) {
      return
    }
    tmpCtx.translate(offset.x, offset.y)
    tmpCtx.fillStyle = 'white'
    tmpCtx.fillRect(-offset.x, -offset.y, canvas_.width, canvas_.height)
    tmpCtx.scale(scale, scale)
    tmpCtx.fillStyle = 'grey'
    tmpCtx.fillRect(0, 0, tmpCanvas.width, tmpCanvas.height)
    if (props.map) {
      tmpCtx.drawImage(mapCanvas(), 0, 0)
    }
    if (props.marks) {
      for (const mark of props.marks) {
        switch (mark.type) {
          case 'point': {
            tmpCtx.fillStyle = mark.style
            tmpCtx.beginPath()
            tmpCtx.arc(mark.pos.x, mark.pos.y, mark.size || 1, 0, 360)
            tmpCtx.fill()
            tmpCtx.closePath()
            break
          }
          case 'rect': {
            const rotPos = (pos: { x: number; y: number }) => {
              const res = new Vector3().addVectors(
                new Vector3()
                  .subVectors(
                    new Vector3(pos.x, pos.y, 0),
                    new Vector3(mark.pos.x, mark.pos.y, 0),
                  )
                  .applyAxisAngle(new Vector3(0, 0, 1), mark.rot),
                new Vector3(mark.pos.x, mark.pos.y, 0),
              )
              return {
                x: res.x,
                y: res.y,
              }
            }
            const positions = (
              [
                [mark.pos.x - mark.width / 2, mark.pos.y - mark.height / 2],
                [mark.pos.x + mark.width / 2, mark.pos.y - mark.height / 2],
                [mark.pos.x + mark.width / 2, mark.pos.y + mark.height / 2],
                [mark.pos.x - mark.width / 2, mark.pos.y + mark.height / 2],
              ] as const
            ).map(([x, y]) => rotPos({ x, y }))
            tmpCtx.beginPath()
            tmpCtx.moveTo(positions[0].x, positions[0].y)
            for (let i = 1; i < positions.length; i++) {
              tmpCtx.lineTo(positions[i].x, positions[i].y)
            }
            tmpCtx.closePath()
            tmpCtx.fillStyle = mark.style
            tmpCtx.fill()
            break
          }
        }
      }
    }
    if (props.displayPointedMark) {
      tmpCtx.fillStyle = 'green'
      tmpCtx.beginPath()
      tmpCtx.arc(pointedPos_.x, pointedPos_.y, 1, 0, 360)
      tmpCtx.fill()
      tmpCtx.closePath()
    }
    ctx.drawImage(tmpCanvas, 0, 0)
  })

  return (
    <div class='app-view map-renderer' onClick={() => props.onClick?.()}>
      <div class='map-renderer-header'>
        <input
          type='range'
          style='flex: 1; display: block;'
          name='缩放'
          min='0.1'
          max='10'
          value='1'
          step='0.1'
          onChange={ev => {
            setCanvasSettings(prev => ({
              ...prev,
              scale: Number.parseFloat(ev.target.value),
            }))
          }}
        />
      </div>
      <canvas
        id='draggable-canvas'
        ref={x => setCanvas(x)}
        onClick={ev => {
          const canvasSettings_ = canvasSettings()
          const bounds = ev.target.getBoundingClientRect()
          const relativePos = {
            x: ev.clientX - bounds.left,
            y: ev.clientY - bounds.top,
          }
          setPointedPos({
            x:
              (relativePos.x - canvasSettings_.offset.x) /
              canvasSettings_.scale,
            y:
              (relativePos.y - canvasSettings_.offset.y) /
              canvasSettings_.scale,
          })
        }}
      />
    </div>
  )
}
