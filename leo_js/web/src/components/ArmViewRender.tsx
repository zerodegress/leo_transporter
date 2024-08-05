import { createEffect, createMemo, createSignal } from 'solid-js'
import * as THREE from 'three'

export const ArmViewRender = () => {
  const [viewElement, setViewElement] = createSignal<HTMLDivElement>()
  const [viewSize, setViewSize] = createSignal({
    width: 0,
    height: 0,
  })
  const resizeObsrv = new ResizeObserver(evs => {
    for (const ev of evs) {
      setViewSize({
        width: ev.contentRect.width,
        height: ev.contentRect.height,
      })
    }
  })
  const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000)

  createEffect(() => {
    const viewSize_ = viewSize()

    camera.aspect = viewSize_.width / viewSize_.height
    camera.position.x = -1
    camera.position.y = 0
    camera.position.z = 0
    camera.rotateX(90)
    camera.rotateZ(-90)
  })

  const scene = new THREE.Scene()

  const renderer = new THREE.WebGLRenderer()

  const geometry = new THREE.CylinderGeometry(0.01, 0.01, 0.1)
  const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 })
  const cube = new THREE.Mesh(geometry, material)
  cube.rotateX(90)
  cube.rotateZ(-90)
  scene.add(cube)

  createEffect(() => {
    const viewSize_ = viewSize()
    renderer.setSize(viewSize_.width, viewSize_.height)
    renderer.setAnimationLoop(() => {
      renderer.render(scene, camera)
    })
  })

  createEffect(() => {
    const viewElement_ = viewElement()
    if (!viewElement_) {
      return
    }
    setViewSize({
      width: viewElement_.clientWidth,
      height: viewElement_.clientHeight,
    })
    resizeObsrv.disconnect()
    resizeObsrv.observe(viewElement_)
  })

  createEffect(() => {})

  return (
    <div
      class='app-view arm-view'
      ref={ele => {
        setViewElement(ele)
      }}
    >
      {renderer.domElement}
    </div>
  )
}
