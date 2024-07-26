import logging
import time
from typing import Tuple, Optional
import math
import sys

import roslibpy
import roslibpy.actionlib

LEO_ADDR = "192.168.31.200"
logging.basicConfig(level=logging.INFO)

class LEOCore:
    """
    LEO 机器人核心控制类
    """

    APRILTAG_RATE = 1000 # AprilTag坐标系转换比例( AprilTag：单位m，Dobot：单位mm)

    dobot_error = 0.001 # 机械臂误差
    grab_height = -25 # 机械臂抓取高度


    def __init__(self) -> None:
        self.__ros = roslibpy.Ros(host=LEO_ADDR, port=9090)
        self.__ros.run()
        self.seq = 0
        self.goal_id = 0

    def init(self) -> None:
        """
        初始化
        """

        # 设置机械臂JUMP模式参数
        self._dobot_set_ptp_jump_params(20, 100)
        # 校准机械臂
        self._dobot_set_home()

    # 小车底盘相关
    def _driver_set_position(self,x:float,y:float,theta:float) -> bool:
        """
        设置小车底盘相对于建图原点位置

        :param x: x坐标 单位：m
        :param y: y坐标 单位：m
        :param theta: 旋转角度 单位：角度
        """
        def show_position(msg):
            pose = msg["base_position"]["pose"]
            logging.info("当前状态：{}".format(goal.status))
            logging.info("小车运动中，当前位置：{}，朝向：{}".format(pose["position"],pose["orientation"]))

        logging.info("设置小车目标位置：({},{},{})".format(x,y,theta))
        self.goal_id += 1
        data = {
            "target_pose":{
                "header":{
                    "seq": self.seq,
                    "stamp":{
                        "secs": 0,
                        "nsecs": 0
                    },
                    "frame_id": "map"
                },
                "pose": {
                    "position": {
                        "x": x,
                        "y": y,
                        "z": 0.0
                    },
                    "orientation": {
                        "x": 0.0,
                        "y": 0.0,
                        "z": math.sin(math.radians(theta) / 2.0),
                        "w": math.cos(math.radians(theta) / 2.0)
                    }
                }
            }
        }
        
        action_client = roslibpy.actionlib.ActionClient(self.__ros, "/move_base", "move_base_msgs/MoveBaseAction")
        goal = roslibpy.actionlib.Goal(action_client, roslibpy.Message(data))
        goal.on("feedback", show_position)
        try:
            goal.send()
            logging.info("小车底盘位置设置成功，正在等待小车抵达目的地")
            goal.wait()
        except KeyboardInterrupt:
            logging.warning("检测到键盘中断，停止小车运动")
            self._driver_stop_position()
            sys.exit()
        except Exception as e:
            logging.error("设置小车底盘位置失败，错误信息：{}".format(e))
            self._driver_stop_position()
            sys.exit()
        else:
            logging.info("小车抵达目的地")
        finally:
            action_client.dispose()

    def _driver_stop_position(self) -> None:
        """
        停止小车底盘
        ！！！goal.cancel()无法使用
        """
        try:
            talker = roslibpy.Topic(self.__ros, "/move_base/cancel", "actionlib_msgs/GoalID")
            talker.publish(roslibpy.Message({}))
        except Exception as e:
            logging.error("停止小车底盘失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("小车底盘停止成功")
        finally:
            time.sleep(0.1)
            talker.unadvertise()



    # 机械臂相关
    def _dobot_set_ptp_jump_params(self,jump_height:float, z_limit:float) -> bool:
        """
        设置机械臂JUMP模式参数

        :param jump_height: 抬升高度
        :param z_limit: 最大抬升高度
        :return: err_flag: 错误标志
        """
        logging.info("开始设置机械臂JUMP模式参数")
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetPTPJumpParams", "dobot/SetPTPJumpParams")
            params =  {
                "jumpHeight": jump_height,
                "zLimit": z_limit
            }
            client.call(roslibpy.ServiceRequest(params))
        except Exception as e:
            logging.error("设置机械臂JUMP模式参数失败，错误信息：{}".format(e))
            sys.exit()

    def _dobot_get_position(self) -> Tuple[float,float,float,float,Tuple[float,float,float]]:
        """
        获取机械臂位置
        return: x,y,z,r: 位置坐标
        return: jointAngle: 关节角度
        """
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/GetPose", "dobot/GetPose")
            result = client.call(roslibpy.ServiceRequest({}))
            x = result.get("x")
            x = result.get("x")
            y = result.get("y")
            z = result.get("z")
            r = result.get("r")
            jointAngle = tuple(result.get("jointAngle"))
        except Exception as e:
            logging.error("获取dobot位置失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("获取dobot位置成功")
            logging.info("机械臂坐标系:({}，{}，{},{})，机械臂关节轴{}".format(x,y,z,r,jointAngle))
        
            return x,y,z,r,jointAngle
    
    def _dobot_position_wait(self, expected_x:float, expected_y:float, expected_z:float, expected_r:float) -> None:
        """
        :param expected_x: 期望x坐标
        :param expected_y: 期望y坐标
        :param expected_z: 期望z坐标
        :param expected_r: 期望r坐标
        """
        while True:
            now_x, now_y, now_z, now_r, _ = self._dobot_get_position()
            logging.info("机械臂运动中，当前位置：({},{},{},{})".format(now_x,now_y,now_z,now_r))
            if (
                abs(now_x-expected_x) < self.dobot_error 
                and abs(now_y-expected_y) < self.dobot_error 
                and abs(now_z-expected_z) < self.dobot_error 
                and abs(now_r-expected_r) < self.dobot_error
            ):
                break
                
            time.sleep(0.5)
    
    def _dobot_set_position(self,ptpMode:int, x:float, y:float, z:float, r:float = 0.0) -> None:
        """
        设置机械臂位置

        :param ptpMode: 位置模式
        :param x: x坐标
        :param y: y坐标
        :param z: z坐标
        :param r: r坐标

        当Y=-310时，Z的范围是   -90~100
        当Y=-300时, Z的范围是  -100 ~120
        当Y=-290时，Z的范围是   -110~135
        注意，这里下方有气泵阻挡，所以Y不能大于-235
        当Y=-235时，Z的范围是   -140~165
        Z=85  Y的范围是    -310 ~  -190
        Z=55  Y的范围是    -320 ~  -175
        Z= 95  Y的范围是	  -310 ~-190
        Z= -17 Y的范围是	  -328 ~ -174
        """
        if not ptpMode in (0,1,2):
            logging.error("暂不支持该ptpMode：{}".format(ptpMode))
            sys.exit()
        
        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetPTPCmd", "dobot/SetPTPCmd")
            params = {
                "ptpMode": ptpMode,
                "x": x,
                "y": y,
                "z": z,
                "r": r
            }
            client.call(roslibpy.ServiceRequest(params))
            self._dobot_position_wait(x, y, z, r)
        except Exception as e:
            logging.error("设置dobot位置失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot位置成功")

    def _dobot_set_position_safe(self, ptpMode:int, x:float, y:float, z:float, r:float = 0.0) -> None:
        """
        安全移动机械臂
        """
        self._dobot_set_position(ptpMode=1, x=0, y=100, z= 100, r=0)
        self._dobot_set_position(ptpMode=ptpMode, x=x, y=y, z=z, r=r)

    def _dobot_set_home(self) -> None:
        """
        安全复位
        """
        logging.info("开始安全复位")
        try:
            self._dobot_set_position(1,200,0,100,0)
            client = roslibpy.Service(self.__ros, "/DobotServer/SetHOMECmd", "dobot/SetHOMECmd")
            logging.info("开始校准机械臂")
            client.call(roslibpy.ServiceRequest({}))
            time.sleep(25)
            logging.info("校准机械臂完成")
            self._dobot_set_position(0,0,150,-35,0)
        except Exception as e:
            logging.error("设置dobot复位失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot复位成功")
    
    def _dobot_set_suction_cup(self, enable_ctrl:bool, suck:bool) -> None:
        """
        吸盘控制

        :param enable_ctrl: 是否启用控制
        :param suck: ture: 吸附 false: 释放
        """
        if enable_ctrl:
            _enable_ctrl = 1
        else:
            _enable_ctrl = 0

        if suck:
            _suck = 1
        else:
            _suck = 0

        try:
            client = roslibpy.Service(self.__ros, "/DobotServer/SetEndEffectorSuctionCup", "dobot/SetEndEffectorSuctionCup")
            params = {
                "enableCtrl": _enable_ctrl,
                "suck": _suck
            }
            client.call(roslibpy.ServiceRequest(params))
        except Exception as e:
            logging.error("设置dobo吸盘失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("设置dobot吸盘成功")

    def _dobot_get_alarm(self):
        """
        判断机械臂是否有（超限）报警
        """
        client = roslibpy.Service(self.__ros, "/DobotServer/GetAlarmsState", "dobot/GetAlarmsState")
        result = client.call(roslibpy.ServiceRequest({}))

        # if client.call(roslibpy.ServiceRequest({})) != [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]:
        #     self._dobot_clear_alarm()
        #     raise RuntimeError("机械臂超限！已清除报警！请检查程序！")
            
    def _dobot_clear_alarm(self):
        """
        清除机械臂报警
        """
        client = roslibpy.Service(self.__ros, "/DobotServer/ClearAllAlarmsState", "dobot/ClearAllAlarmsState")
        result = client.call(roslibpy.ServiceRequest({}))
        print(result)

    def _apriltag_get_position(self, tag_id:int) -> Tuple[float,float]:
        """
        获取 AprilTag 位置

        :param tag_id: AprilTag ID
        :return: x,y: x,y 位置坐标， z 坐标无法通过该方法获取
        """
        position = (None,None)
        MAX_TRY = 10

        def on_msg(msg):
            if msg["id"] == tag_id:
                point = msg["pose"]["point"]
                position = (point["x"], point["y"])

        try:
            sub = roslibpy.Topic(self.__ros, "target_to_dobot_point", "apriltag_ros/TargetAprilTag")
            sub.subscribe(on_msg)
            count = 0
            while position == (None,None):
                count += 1

                if count >= MAX_TRY:
                    raise RuntimeError("未找到AprilTag ID：{}".format(tag_id,))
                else:
                    time.sleep(0.1)
        except Exception as e:
            logging.error("获取AprilTag位置失败，错误信息：{}".format(e))
            sys.exit()
        else:
            logging.info("获取AprilTag位置成功")
        finally:
            sub.unsubscribe()

        x = position[0] * self.APRILTAG_RATE
        y = position[0] * self.APRILTAG_RATE

        logging.info("AprilTag坐标系:({},{})".format(x,y))

        return x, y
    
    def _dobot_track_apriltag(self, tag_id:int, z:Optional[float] = None) -> None:
        """
        根据 AprilTag ID 追踪目标

        :param tag_id: AprilTag ID
        :param z: 机械臂抓取高度（默认self.grab_height）
        """
        x, y = self._apriltag_get_position(tag_id)
        if z is None:
            z = self.grab_height

        self._dobot_set_position(2,x,y,z,0)

leo = LEOCore()