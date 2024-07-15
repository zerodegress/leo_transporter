export const drawMapWithCanvas = (
  canvas: HTMLCanvasElement,
  mapData: Uint8Array,
  options: {
    width: number
    height: number
    offset?: {
      x: number
      y: number
    }
    scale?: number
  },
) => {
  const { width, height } = options
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    return
  }
  const tmpCanvas = document.createElement('canvas')
  tmpCanvas.width = width
  tmpCanvas.height = height
  const tmpCtx = tmpCanvas.getContext('2d')
  if (!tmpCtx) {
    return
  }
  const imageData = tmpCtx.createImageData(width, height)
  for (let i = 0; i < mapData.length; i++) {
    const grayVal = mapData[i] === 255 ? 100 : mapData[i] === 100 ? 0 : 255
    imageData.data[i * 4] = grayVal
    imageData.data[i * 4 + 1] = grayVal
    imageData.data[i * 4 + 2] = grayVal
    imageData.data[i * 4 + 3] = 255
  }
  tmpCtx.putImageData(imageData, 0, 0)
  ctx.clearRect(0, 0, 1000, 1000)
  ctx.drawImage(
    tmpCanvas,
    0,
    0,
    width,
    height,
    options.offset?.x || 0,
    options.offset?.y || 0,
    width * (options.scale || 0),
    height * (options.scale || 0),
  )
}
