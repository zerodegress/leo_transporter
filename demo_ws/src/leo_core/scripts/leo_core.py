#!/usr/bin/env python3

import rospy
from dobot.srv import *

class LEOCore:
    def _dobot_set_postion(self, ptpMode:int, x:float, y:float, z:float,):

        # 构造请求
        request = SetPTPCmdRequest()
        request.ptpMode = ptpMode
        request.x = x
        request.y = y
        request.z = z
        rospy.loginfo(f"机械臂位置设置请求参数：({ptpMode},{x},{y},{z})")

        # 发送请求
        response = self.client_dobot_ptp.call(request)
        rospy.loginfo(f"机械臂位置设置请求响应：结果：{response.result}；队列：{response.queuedCmdIndex}")

    def _dobot_set_home(self):
        self._dobot_set_postion(0,200,0.100,0) # 安全复位
        
        request = SetHOMECmdRequest()
        response = self.client_dobot_sethome.call(request)

        rospy.loginfo(f"机械臂复位相应：结果：{response.result}；队列：{response.queuedCmdIndex}")

    def _dobot_set_SuctionCup(self,enable_ctrl:bool, suck:bool):
        request = SetEndEffectorSuctionCupRequest()
        request.enableCtrl = enable_ctrl
        request.suck = suck

        response = self.client_dobot_SuctionCup.call(request)
        rospy.loginfo(f"吸盘设置相应：结果：{response.result}；队列：{response.queuedCmdIndex}")


    def __init__(self):
        rospy.init_node('leo_core', anonymous=True)

        # 设置相关客户端
        self.client_dobot_ptp = rospy.ServiceProxy("/DobotServer/SetPTPJumpCmd", SetPTPCmd, queue_size=10)
        self.client_dobot_sethome = rospy.ServiceProxy("/DobotServer/SetHOMECmd", SetHOMECmd, queue_size=10)
        self.client_dobot_SuctionCup = rospy.ServiceProxy("/DobotServer/SetEndEffectorSuctionCup",SetEndEffectorSuctionCup, queue_size=10)

        # 确保服务端正确启动
        self.client_dobot_ptp.wait_for_service() 
        self.client_dobot_sethome.wait_for_service()
        self.client_dobot_SuctionCup.wait_for_service


        # 初始化
        self._dobot_set_home() # 开始复位


if __name__ == "__main__":

    leo = LEOCore()
