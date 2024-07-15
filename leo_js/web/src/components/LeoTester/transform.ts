export { lookup_transform_from_bufs as lookupTransformFromBufs } from '../../../autogen/transform/leorust_transform'

export const convertMapPosToRealPos = (
  mapPos: { x: number; y: number },
  options: {
    resolution: number
    origin: { x: number; y: number }
  },
) => {
  return {
    x: mapPos.x * options.resolution + options.origin.x,
    y: mapPos.y * options.resolution + options.origin.y,
  }
}

export const convertRealPosToMapPos = (
  realPos: { x: number; y: number },
  options: {
    resolution: number
    origin: { x: number; y: number }
  },
) => ({
  x: (realPos.x - options.origin.x) / options.resolution,
  y: (realPos.y - options.origin.y) / options.resolution,
})
