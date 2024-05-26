import Graph from 'graph-data-structure'
import { Transform, TransformStamped } from './msgs'
import { quat } from 'gl-matrix'

export const allNodes = (transforms: TransformStamped[]): string[] =>
  transforms.map(tran => tran.header.frame_id)

export const allEdges = (
  transforms: TransformStamped[],
): [[string, string], Transform][] =>
  transforms.map(
    tran =>
      [[tran.header.frame_id, tran.child_frame_id], tran.transform] as const,
  )

export const lookupTransform = (
  transforms: TransformStamped[],
  target: string,
  source: string,
): Transform => {
  const nodes = allNodes(transforms)
  const edges = transforms.map(
    tran =>
      [[tran.header.frame_id, tran.child_frame_id], tran.transform] as const,
  )
  const graph = Graph()
  nodes.forEach(node => graph.addNode(node))
  edges.forEach(([[src, tgt]]) => graph.addEdge(src, tgt))
  const path = graph.shortestPath(source, target)
  const result: Transform = {
    translation: {
      x: 0,
      y: 0,
      z: 0,
    },
    rotation: {
      x: 0,
      y: 0,
      z: 0,
      w: 0,
    },
  }
  path.forEach((lnode, index) => {
    if (index >= path.length - 1) {
      return
    }
    const rnode = path[index + 1]
    const [, transform] =
      edges.find(([[l, r]]) => lnode == l && rnode == r) ||
      (() => {
        const [, transform] = edges.find(
          ([[l, r]]) => lnode == r && rnode == l,
        ) || [,]
        if (!transform) {
          return
        }
        return [
          ,
          {
            translation: {
              x: -transform.translation.x,
              y: -transform.translation.y,
              z: -transform.translation.z,
            },
            rotation: (() => {
              const q = quat.fromValues(
                transform.rotation.x,
                transform.rotation.y,
                transform.rotation.z,
                transform.rotation.w,
              )
              let qc = quat.create()
              quat.invert(qc, q)
              return {
                x: qc[0],
                y: qc[1],
                z: qc[2],
                w: qc[3],
              }
            })(),
          },
        ]
      })()!
    result.translation = {
      x: result.translation.x + transform.translation.x,
      y: result.translation.y + transform.translation.y,
      z: result.translation.z + transform.translation.z,
    }
    result.rotation = (() => {
      const lq = quat.fromValues(
          result.rotation.x,
          result.rotation.y,
          result.rotation.z,
          result.rotation.w,
        ),
        rq = quat.fromValues(
          transform.rotation.x,
          transform.rotation.y,
          transform.rotation.z,
          transform.rotation.w,
        )
      let resq = quat.create()
      quat.mul(resq, lq, rq)
      return {
        x: resq[0],
        y: resq[1],
        z: resq[2],
        w: resq[3],
      }
    })()
  })
  return result
}
