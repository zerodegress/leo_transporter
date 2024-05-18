export type OccupancyGrid = {
  header: Header
  info: MapMetaData
  data: number[]
}

export type Point = {
  x: number
  y: number
  z: number
}

export type Quaternion = {
  x: number
  y: number
  z: number
  w: number
}

export type Pose = {
  position: Point
  orientation: Quaternion
}

export type MapMetaData = {
  map_load_time: Time
  resolution: number
  width: number
  height: number
  origin: Pose
}

export type Header = {
  seq: number
  stamp: Time
}

export type Time = {
  sec: number
  nsec: number
}
