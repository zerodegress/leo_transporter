import logging
import time
from typing import Tuple, Optional
import math

import roslibpy
import roslibpy.actionlib

from leobridge import LeoBridge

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
        self._bridge = LeoBridge(addr=LEO_ADDR, port=9090)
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
        print(goal.goal_id)
        try:
            goal.send()
            logging.info("小车底盘位置设置成功，正在等待小车抵达目的地")
            goal.wait()
        except KeyboardInterrupt:
            logging.warning("检测到键盘中断，停止小车运动")
            self._driver_stop_position()
        except Exception as e:
            logging.error("设置小车底盘位置失败，错误信息：{}".format(e))
            self._driver_stop_position()
        else:
            logging.info(goal.result)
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

        _,err_flag = self._bridge.call("/DobotServer/SetPTPJumpParams", "dobot/SetPTPJumpParams", {
            "jumpHeight": jump_height,
            "zLimit": z_limit
        })

        if err_flag:
            logging.error("设置 dobot JUMP 参数失败")
            return True
        else:
            return False

    def _dobot_set_position(self,ptpMode:int, x:float, y:float, z:float, r:float = 0.0) -> bool:
        """
        设置机械臂位置

        :param ptpMode: 位置模式
        :param x: x坐标
        :param y: y坐标
        :param z: z坐标
        :param r: r坐标
        :return: err_flag: 错误标志
        """

        now_x, now_y, now_z, now_r, now_angle, _ = self._dobot_get_position()

        _,err_flag = self._bridge.call("/DobotServer/SetPTPCmd", "dobot/SetPTPCmd", {
            "ptpMode": ptpMode,
            "x": x,
            "y": y,
            "z": z,
            "r": r
        })

        if err_flag:
            logging.error("设置 dobot 位置失败")
            return True
        else:
            logging.info("机械臂位置设置成功：ptpMode：{}，({},{},{},{})".format(ptpMode,x,y,z,r))
            # 0-2：笛卡尔坐标
            if ptpMode in [0,1,2]:
                _ = self._dobot_position_wait(True,x,y,z,r)
            # 3-5：关节坐标
            elif ptpMode in [3,4,5]:
                _ = self._dobot_position_wait(False,x,y,z,r)
            # 6：关节坐标增量
            elif ptpMode == 6:
                x += now_angle[0]
                y += now_angle[1]
                z += now_angle[2]
                r += now_angle[3]
                _ = self._dobot_position_wait(False,x,y,z,r)
            # 7-9：笛卡尔坐标增量
            elif ptpMode in [7,8,9]:
                x += now_x
                y += now_y
                z += now_z
                r += now_r
                _ = self._dobot_position_wait(True,x,y,z,r)
            else:
                logging.warning("ptpMode数值错误，传入数值：{}".format(ptpMode))
                return True
            
            return False
    
    def _dobot_get_position(self) -> tuple:
        """
        获取机械臂位置

        return: x,y,z,r: 位置坐标
        return: jointAngle: 关节角度
        return: err_flag: 错误标志
        """

        result,err_flag = self._bridge.call("/DobotServer/GetPose", "dobot/GetPose", {})
        
        if err_flag:
            logging.error("获取 dobot 位置失败")
            return 0,0,0,(0,0,0,0),True
        
        x = result.get("x")
        y = result.get("y")
        z = result.get("z")
        r = result.get("r")
        jointAngle = tuple(result.get("jointAngle"))

        logging.info("机械臂坐标系:({}，{}，{},{})，机械臂关节轴{}".format(x,y,z,r,jointAngle))
        
        return x,y,z,r,jointAngle,False

    def _dobot_set_home(self):
        """
        安全复位
        """

        err_flag1 = self._dobot_set_position(0,200,0,100,0)
        _, err_flag2 = self._bridge.call("/DobotServer/SetHOMECmd", "dobot/SetHOMECmd", {})
        
        time.sleep(25)

        err_flag3 = self._dobot_set_position(0,0,-200,-35,0)

        if not err_flag1 and not err_flag2 and not err_flag3:
            return False
        else:
            return True

    def _dobot_position_wait(self, XYZmod:bool, expected_x:float, expected_y:float, expected_z:float, expected_r:float) -> bool:
        """
        :param XYZmod: True: 笛卡尔坐标系，False: 关节坐标系
        :param expected_x: 期望x坐标
        :param expected_y: 期望y坐标
        :param expected_z: 期望z坐标
        :param expected_r: 期望r坐标
        :return: err_flag: 错误标志
        """
        while True:
            now_x, now_y, now_z, now_r, now_angle, err_flag = self._dobot_get_position()
            if not err_flag:
                if XYZmod: # 笛卡尔坐标系
                    if abs(now_x-expected_x) < self.dobot_error and abs(now_y-expected_y) < self.dobot_error and abs(now_z-expected_z) < self.dobot_error and abs(now_r-expected_r) < self.dobot_error:
                        break
                else: # 关节坐标系
                    if abs(now_angle[0]-expected_x) < self.dobot_error and abs(now_angle[1]-expected_y) < self.dobot_error and abs(now_angle[2]-expected_z) < self.dobot_error and abs(now_angle[3]-expected_r) < self.dobot_error:
                        break
                time.sleep(1)
            else:
                break
        return err_flag
    
    def _dobot_set_suction_cup(self,enable_ctrl:bool, suck:bool) -> bool:
        """
        吸盘控制

        :param enable_ctrl: 是否启用控制
        :param suck: ture: 吸附 false: 释放
        """

        _, err_flag = self._bridge.call("/DobotServer/SetEndEffectorSuctionCup", "dobot/SetEndEffectorSuctionCup", {
            "enableCtrl": enable_ctrl,
            "suck": suck
        })

        return err_flag

    def _apriltag_get_position(self, tag_id:int) -> Tuple[float,float,bool]:
        """
        获取 AprilTag 位置

        :param tag_id: AprilTag ID
        :return: x,y: x,y 位置坐标， z 坐标无法通过该方法获取
        :return: err_flag: 错误标志
        """

        MAX_TRY = 10

        count = 0
        while True:
            result = self._bridge.wait_for_message("target_to_dobot_point", "apriltag_ros/TargetAprilTag")
            if result["id"] == tag_id:
                break
            count += 1
            if count >= MAX_TRY:
                logging.warning("未找到AprilTag ID：{}".format(tag_id,))
                return 0, 0, True

        x = result["pose"]["point"]["x"] * self.APRILTAG_RATE
        y = result["pose"]["point"]["y"] * self.APRILTAG_RATE

        logging.info("AprilTag坐标系:({},{})".format(x,y))

        return x, y, False

           
    
    def _dobot_track_apriltag(self, tag_id:int, z:Optional[float] = None) -> bool:
        """
        根据 AprilTag ID 追踪目标

        :param tag_id: AprilTag ID
        :param z: 机械臂抓取高度（默认 self.grab_height）
        :return: err_flag: 错误标志
        """

        x, y, err_flag = self._apriltag_get_position(tag_id)
        if z is None:
            z = self.grab_height

        if err_flag:
            logging.warning("未检测到AprilTag{}目标".format(tag_id))

            return True
        
        else:
            logging.info("AprilTag{}目标位置：({},{},{})".format(tag_id,x,y,z))

            self._dobot_set_position(2,x,y,z,0)

            return False

leo = LEOCore()