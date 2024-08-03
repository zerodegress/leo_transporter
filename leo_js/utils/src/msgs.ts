export type OccupancyGrid = {
  header: Header
  info: MapMetaData
  data: number[]
}

export type TFMessage = {
  transforms: TransformStamped[]
}

export type TransformStamped = {
  header: Header
  child_frame_id: string
  transform: Transform
}

export type Transform = {
  translation: Point
  rotation: Quaternion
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

export type PoseStamped = {
  header: Header
  pose: Pose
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
  frame_id: string
}

export type Time = {
  secs: number
  nsecs: number
}

export type GoalID = {
  stamp: Time
  id: string
}

export type PoseArray = {
  header: Header
  poses: Pose[]
}
