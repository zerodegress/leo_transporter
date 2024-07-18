import ROSLIB from 'roslib'
import { createEffect, createSignal, onCleanup } from 'solid-js'

export const CameraTester = (props: { ros: ROSLIB.Ros | undefined }) => {
  // const [image, setImage] = createSignal<Uint8Array | undefined>(undefined)
  // const [camSub, setCamSub] = createSignal<ROSLIB.Topic | undefined>(undefined)
  // const [imageDataUrl, setImageDataUrl] = createSignal<string | undefined>(
  //   undefined,
  // )

  // createEffect(() => {
  //   const image_ = image()
  //   if (!image_) {
  //     return
  //   }
  //   const reader = new FileReader()
  //   reader.addEventListener('loadend', ev => {
  //     const result = ev.target?.result
  //     if (!result) {
  //       return
  //     }
  //     setImageDataUrl(result as string)
  //   })
  //   reader.readAsDataURL(new Blob([image_], { type: 'image/jpeg' }))
  // })

  // createEffect(() => {
  //   if (!props.ros) {
  //     return
  //   }
  //   setCamSub(prev => {
  //     if (prev) {
  //       prev.unsubscribe()
  //     }
  //     if (!props.ros) {
  //       return
  //     }
  //     const camSub_ = new ROSLIB.Topic({
  //       ros: props.ros,
  //       name: '/usb_cam/image_raw/compressed',
  //       messageType: 'sensor_msgs/CompressedImage',
  //       queue_size: 1,
  //       queue_length: 1,
  //     })
  //     camSub_.subscribe(msg => {
  //       console.log(msg)
  //       // const data = Object.assign({}, msg) as {
  //       //   header: unknown
  //       //   format: string
  //       //   data: number[]
  //       // }
  //       // console.log(typeof data.data)
  //       // setImage(new Uint8Array(data.data))
  //     })
  //     return camSub_
  //   })
  // })

  // onCleanup(() => {
  //   const camSub_ = camSub()
  //   if (camSub_) {
  //     camSub_.unsubscribe()
  //     setCamSub(undefined)
  //   }
  // })
  // return (
  //   <div>
  //     <img src={imageDataUrl()} />
  //   </div>
  // )
  return <div></div>
}
