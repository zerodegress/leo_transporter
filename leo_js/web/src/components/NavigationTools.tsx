import { msgs } from '@leojs/utils'
import ROSLIB from 'roslib'
import { createEffect, createMemo, createSignal, onCleanup } from 'solid-js'
import * as clipboard from 'clipboard-polyfill'
import { MapMark } from './MapRender'
import { convertMapPosToRealPos, convertRealPosToMapPos } from '../postrans'
import { Quaternion, Vector3 } from 'three'

export const NavigationTools = (props: {
  ros?: ROSLIB.Ros
  robotPose?: msgs.Pose
  map?: msgs.OccupancyGrid
  pointedPos: { x: number; y: number }
  onMarks?: (marks: MapMark[]) => void
}) => {
  const robotPose = createMemo(() => props.robotPose)
  const map = createMemo(() => props.map)
  const ros = createMemo(() => props.ros)
  const pointedPos = createMemo(() => props.pointedPos)
  const [amclParticlesCloud, setAmclParticlesCloud] =
    createSignal<msgs.PoseArray>()
  const [showAmclParticlesCloud, setShowAmclParticlesCloud] =
    createSignal(false)
  const [moveBaseStatus, setMoveBaseStatus] = createSignal<{
    goal_id: {
      stamp: unknown
      id: string
    }
    status: number
    text: string
  }>()
  const [navigationOrientation, setNavigationOrientation] = createSignal(0)
  const navOrientatioQuat = createMemo(() => {
    const quat = new Quaternion().setFromAxisAngle(
      new Vector3(0, 0, 1),
      navigationOrientation(),
    )
    return {
      x: quat.x,
      y: quat.y,
      z: quat.z,
      w: quat.w,
    }
  })

  const [subscribers, setSubscribers] = createSignal<
    ROSLIB.Topic<ROSLIB.Message>[]
  >([])

  const pubGoal = (pos: { x: number; y: number }) => {
    const { x, y } = pos
    const ros_ = ros()
    if (!ros_) {
      return
    }
    const map_ = map()
    if (!map_) {
      return
    }
    const move_goal = new ROSLIB.Topic({
      ros: ros_,
      name: 'move_base_simple/goal',
      messageType: 'geometry_msgs/PoseStamped',
    })
    move_goal.publish(
      new ROSLIB.Message({
        header: {
          frame_id: '/map',
          seq: 0,
          stamp: {
            secs: 0,
            nsecs: 0,
          },
        },
        pose: {
          orientation: navOrientatioQuat(),
          position: {
            x,
            y,
            z: 0,
          },
        },
      } as msgs.PoseStamped),
    )
  }

  onCleanup(() => {
    for (const sub of subscribers()) {
      sub.unsubscribe()
    }
  })

  createEffect(() => {
    const ros_ = ros()
    if (!ros_) {
      return
    }
    setSubscribers(prev => {
      for (const sub of prev) {
        sub.unsubscribe()
      }
      const topics: ROSLIB.Topic[] = []
      const particleCloud = new ROSLIB.Topic({
        ros: ros_,
        name: 'particlecloud',
        messageType: 'geometry_msgs/PoseArray',
      })
      particleCloud.subscribe(msg => {
        setAmclParticlesCloud(Object.assign({}, msg) as msgs.PoseArray)
      })
      topics.push(particleCloud)

      const moveBaseResult = new ROSLIB.Topic({
        ros: ros_,
        name: '/move_base/status',
        messageType: 'actionlib_msgs/GoalStatusArray',
      })
      moveBaseResult.subscribe(msg => {
        setMoveBaseStatus(
          Object.assign(
            {},
            (
              msg as {
                status_list: {
                  goal_id: {
                    stamp: unknown
                    id: string
                  }
                  status: number
                  text: string
                }[]
              }
            ).status_list.pop(),
          ),
        )
      })
      topics.push(moveBaseResult)
      return topics
    })
  })

  createEffect(() => {
    props.onMarks?.(
      showAmclParticlesCloud()
        ? amclParticlesCloud()?.poses.map(part => {
            const map_ = map()
            if (!map_) {
              return {
                type: 'point' as const,
                style: 'red',
                pos: {
                  x: 0,
                  y: 0,
                },
                size: 0.5,
              }
            }
            const { x, y } = convertRealPosToMapPos(
              { x: part.position.x, y: part.position.y },
              {
                resolution: map_.info.resolution,
                origin: map_.info.origin.position,
              },
            )
            return {
              type: 'point' as const,
              style: 'red',
              pos: {
                x,
                y,
              },
              size: 0.5,
            }
          }) || []
        : [],
    )
  })

  return (
    <div class='app-header'>
      <div>
        {(() => {
          const robotPose_ = robotPose()
          if (!robotPose_) {
            return ''
          }
          const formatter = new Intl.NumberFormat(undefined, {
            maximumFractionDigits: 4,
            minimumFractionDigits: 4,
          })
          const { x, y } = {
            x: robotPose_.position.x,
            y: robotPose_.position.y,
          }
          return `robot: ${formatter.format(x)}, ${formatter.format(y)}`
        })()}
      </div>
      <button
        onClick={() => {
          const robotPose_ = robotPose()
          if (!robotPose_) {
            return ''
          }
          const { x, y } = {
            x: robotPose_.position.x,
            y: robotPose_.position.y,
          }
          clipboard.writeText(`{x: ${x}, y: ${y}}`)
        }}
      >
        复制机器人姿态
      </button>
      <div>
        {(() => {
          const map_ = map()
          if (!map_) {
            return ''
          }
          const formatter = new Intl.NumberFormat(undefined, {
            maximumFractionDigits: 4,
            minimumFractionDigits: 4,
          })
          const { x, y } = convertMapPosToRealPos(pointedPos(), {
            resolution: map_.info.resolution,
            origin: map_.info.origin.position,
          })
          return `mouse: ${formatter.format(x)}, ${formatter.format(y)}`
        })()}
      </div>
      <button
        onClick={() => {
          clipboard.writeText(JSON.stringify(pointedPos()))
        }}
      >
        复制鼠标位置
      </button>
      <button
        onClick={() => {
          setShowAmclParticlesCloud(prev => !prev)
        }}
      >
        {showAmclParticlesCloud() ? '隐藏amcl粒子云' : '显示amcl粒子云'}
      </button>
      <div>
        {(() => {
          switch (moveBaseStatus()?.status) {
            case 0:
              return '队列中'
            case 1:
              return '执行中'
            case 2:
              return '已取消'
            case 3:
              return '已成功'
            case 4:
              return '已终止'
            case 5:
              return '已拒绝'
            case 6:
              return '正在取消'
            case 7:
              return '正在恢复'
            case 8:
              return '已恢复'
            case 9:
              return '已丢失'
          }
        })()}
      </div>
      <div class='app-header-input-wrapper'>
        <input
          onChange={ev =>
            setNavigationOrientation(Number.parseFloat(ev.target.value))
          }
          value={navigationOrientation()}
        />
      </div>
      <button
        onClick={() => {
          const map_ = map()
          if (!map_) {
            return
          }
          pubGoal(
            convertMapPosToRealPos(pointedPos(), {
              resolution: map_.info.resolution,
              origin: map_.info.origin.position,
            }),
          )
        }}
      >
        发布目的地
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          new ROSLIB.Topic({
            ros: ros_,
            name: 'move_base/cancel',
            messageType: 'actionlib_msgs/GoalID',
          }).publish(new ROSLIB.Message(moveBaseStatus()?.goal_id))
        }}
      >
        立即停止导航
      </button>
    </div>
  )
}
