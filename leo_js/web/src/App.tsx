import { MapMark, MapRenderer } from './components/MapRender'
import { createEffect, createSignal, onCleanup } from 'solid-js'
import ROSLIB from 'roslib'
import { msgs } from '@leojs/utils'
import { convertRealPosToMapPos } from './postrans'
import { Euler, Quaternion } from 'three'
import { RobotArmTools } from './components/RobotArmTools'
import { NavigationTools } from './components/NavigationTools'
import { ArmViewRender } from './components/ArmViewRender'
import { CameraView } from './components/CameraView'

export const App = () => {
  const [pointedPos, setPointedPos] = createSignal({
    x: 0,
    y: 0,
  })
  const [ros, setRos] = createSignal<ROSLIB.Ros>()
  const [map, setMap] = createSignal<msgs.OccupancyGrid>()
  const [robotPose, setRobotPose] = createSignal<msgs.Pose>()
  const [mapMarks, setMapMarks] = createSignal<MapMark[]>([])
  const [view, setView] = createSignal<'map' | 'arm' | 'camera'>('map')

  createEffect(() => {
    const ros_ = ros()
    if (!ros_) {
      return
    }
    ros_.on('error', ev => {
      console.log(ev)
    })
    const robotPose = new ROSLIB.Topic({
      ros: ros_,
      name: '/robot_pose',
      messageType: 'geometry_msgs/Pose',
    })
    robotPose.subscribe(msg => {
      setRobotPose(Object.assign({}, msg) as msgs.Pose)
    })
    const map = new ROSLIB.Topic({
      ros: ros_,
      name: '/map',
      messageType: 'nav_msgs/OccupancyGrid',
    })
    map.subscribe(msg => {
      console.log('map recv')
      setMap(Object.assign({}, msg) as msgs.OccupancyGrid)
    })
  })

  onCleanup(() => {
    const ros_ = ros()
    if (ros_) {
      ros_.close()
    }
  })

  return (
    <div class='app'>
      <div class='app-header'>
        <button
          onClick={() => {
            setRos(prev => {
              if (!prev) {
                try {
                  const ros = new ROSLIB.Ros({
                    url: 'ws://192.168.31.200:9090',
                    groovyCompatibility: false,
                  })
                  return ros
                } catch (err) {
                  console.error(err)
                  return
                }
              } else {
                prev.close()
                return
              }
            })
          }}
        >
          {ros() ? '断开' : '连接'}
        </button>
        <button
          onClick={() => {
            setView(prev => {
              switch (prev) {
                case 'map':
                  return 'arm'
                case 'arm':
                  return 'camera'
                case 'camera':
                  return 'map'
              }
            })
          }}
        >
          切换视图
        </button>
      </div>
      <NavigationTools
        ros={ros()}
        robotPose={robotPose()}
        map={map()}
        pointedPos={pointedPos()}
        onMarks={marks => setMapMarks(marks)}
      />
      <RobotArmTools ros={ros()} />
      {(() => {
        switch (view()) {
          case 'map':
            return (
              <MapRenderer
                map={map()}
                displayPointedMark
                marks={[
                  {
                    type: 'rect',
                    pos: (() => {
                      const map_ = map()
                      if (!map_) {
                        return {
                          x: 0,
                          y: 0,
                        }
                      }
                      const robotPose_ = robotPose()
                      if (!robotPose_) {
                        return {
                          x: 0,
                          y: 0,
                        }
                      }

                      return convertRealPosToMapPos(robotPose_.position, {
                        resolution: map_.info.resolution,
                        origin: map_.info.origin.position,
                      })
                    })(),
                    style: 'blue',
                    rot: (() => {
                      const robotPose_ = robotPose()
                      if (!robotPose_) {
                        return 0
                      }
                      const angle = new Euler().setFromQuaternion(
                        new Quaternion(
                          robotPose_.orientation.x,
                          robotPose_.orientation.y,
                          robotPose_.orientation.z,
                          robotPose_.orientation.w,
                        ),
                      ).z
                      return angle
                    })(),
                    width: (() => {
                      const map_ = map()
                      if (!map_) {
                        return 0
                      }
                      return 0.225 / map_.info.resolution
                    })(),
                    height: (() => {
                      const map_ = map()
                      if (!map_) {
                        return 0
                      }
                      return 0.2 / map_.info.resolution
                    })(),
                  },
                  ...mapMarks(),
                ]}
                onPointerMove={({ x, y }) => {
                  setPointedPos({
                    x,
                    y,
                  })
                }}
              />
            )
          case 'arm':
            return <ArmViewRender />
          case 'camera':
            return <CameraView ros={ros()} />
        }
      })()}
    </div>
  )
}
