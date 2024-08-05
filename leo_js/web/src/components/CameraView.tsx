import ROSLIB from 'roslib'
import { createEffect } from 'solid-js/types/server/reactive.js'

export const CameraView = (props: { ros?: ROSLIB.Ros }) => {
  const canvas = document.createElement('canvas')
  const subs: ROSLIB.Topic[] = []

  const clearSubs = () => {}

  createEffect(() => {
    const ros_ = props.ros
    if (!ros_) {
    }
  })

  return <div class='app-view camera-view'>{canvas}</div>
}
