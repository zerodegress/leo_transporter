import ROSLIB from 'roslib'
import { createMemo, createSignal } from 'solid-js'

export const RobotArmTools = (props: { ros?: ROSLIB.Ros }) => {
  const ros = createMemo(() => props.ros)
  const [robotArmPose, setRobotArmPose] = createSignal({
    x: 0,
    y: 0,
    z: 0,
    r: 0,
  })
  return (
    <div class='app-header'>
      <div class='app-header-input-wrapper'>x</div>
      <div class='app-header-input-wrapper'>
        <input
          onChange={ev =>
            setRobotArmPose(prev => ({
              ...prev,
              x: Number.parseFloat(ev.target.value),
            }))
          }
          value={robotArmPose().x}
        />
      </div>
      <div class='app-header-input-wrapper'>y</div>
      <div class='app-header-input-wrapper'>
        <input
          onChange={ev =>
            setRobotArmPose(prev => ({
              ...prev,
              y: Number.parseFloat(ev.target.value),
            }))
          }
          value={robotArmPose().y}
        />
      </div>
      <div class='app-header-input-wrapper'>z</div>
      <div class='app-header-input-wrapper'>
        <input
          onChange={ev =>
            setRobotArmPose(prev => ({
              ...prev,
              z: Number.parseFloat(ev.target.value),
            }))
          }
          value={robotArmPose().z}
        />
      </div>
      <div class='app-header-input-wrapper'>r</div>
      <div class='app-header-input-wrapper'>
        <input
          onChange={ev =>
            setRobotArmPose(prev => ({
              ...prev,
              r: Number.parseFloat(ev.target.value),
            }))
          }
          value={robotArmPose().r}
        />
      </div>
      <button
        onClick={() => {
          const robotArmPose_ = robotArmPose()
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const dobotSetPTPCmd = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetPTPCmd',
            serviceType: 'dobot/SetPTPCmd',
          })
          dobotSetPTPCmd.callService(
            {
              ptpMode: 1,
              x: robotArmPose_.x,
              y: robotArmPose_.y,
              z: robotArmPose_.z,
              r: robotArmPose_.r,
            },
            res => {
              console.log(res)
            },
          )
        }}
      >
        应用当前机械臂坐标
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const dobotGetPose = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/GetPose',
            serviceType: 'dobot/GetPose',
          })
          dobotGetPose.callService({}, res => {
            setRobotArmPose({
              x: res.x,
              y: res.y,
              z: res.z,
              r: res.r,
            })
          })
        }}
      >
        获取机械臂坐标
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/ClearAllAlarmsState',
            serviceType: 'dobot/ClearAllAlarmsState',
          })
          clearAllAlarmState.callService({}, res => console.log(res))
        }}
      >
        清除机械臂异常标志
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const dobotSetHomeCmd = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetHOMECmd',
            serviceType: 'dobot/SetHOMECmd',
          })
          dobotSetHomeCmd.callService({}, () => {})
        }}
      >
        机械臂复位
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetQueuedCmdClear',
            serviceType: 'dobot/SetQueuedCmdClear',
          })
          clearAllAlarmState.callService({}, () => {})
        }}
      >
        清空机械臂指令队列
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetQueuedCmdStartExec',
            serviceType: 'dobot/SetQueuedCmdStartExec',
          })
          clearAllAlarmState.callService({}, () => {})
        }}
      >
        恢复机械臂
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetQueuedCmdForceStopExec',
            serviceType: 'dobot/SetQueuedCmdForceStopExec',
          })
          clearAllAlarmState.callService({}, () => {})
        }}
      >
        停止机械臂
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetEndEffectorSuctionCup',
            serviceType: 'dobot/SetEndEffectorSuctionCup',
          })
          clearAllAlarmState.callService(
            {
              enableCtrl: 1,
              suck: 1,
              isQueued: false,
            },
            () => {},
          )
        }}
      >
        开启末端执行器
      </button>
      <button
        onClick={() => {
          const ros_ = ros()
          if (!ros_) {
            return
          }
          const clearAllAlarmState = new ROSLIB.Service({
            ros: ros_,
            name: '/DobotServer/SetEndEffectorSuctionCup',
            serviceType: 'dobot/SetEndEffectorSuctionCup',
          })
          clearAllAlarmState.callService(
            {
              enableCtrl: 0,
              suck: 0,
              isQueued: false,
            },
            () => {},
          )
        }}
      >
        关闭末端执行器
      </button>
    </div>
  )
}
