#!/usr/bin/env python3

import rospy
from dobot_msgs.srv import *

class LEOCore:
    def _dobot_set_ptp_jump_params(self, jump_height:float, z_limit:float):
        request = SetPTPJumpParamsRequest()
        request.jumpHeight = jump_height
        request.zLimit = z_limit
        # request.isQueued = False # 默认为Flase
        rospy.loginfo("机械臂JUMP模式参数设置：抬升高度：{}，最大抬升高度：{}".format(jump_height,z_limit))

        response = self.client_dobot_ptp_jump_params.call(request)
        #rospy.loginfo(f"机械臂JUMP模式参数设置响应：")


    def _dobot_set_postion(self, ptpMode:int, x:float, y:float, z:float):
        # 构造请求
        request = SetPTPCmdRequest()
        request.ptpMode = ptpMode
        request.x = x
        request.y = y
        request.z = z
        rospy.loginfo("机械臂位置设置请求参数：({},{},{},{})".format(ptpMode,x,y,z))

        # 发送请求
        response = self.client_dobot_ptp.call(request)
        rospy.loginfo("机械臂位置设置请求响应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))

    def _dobot_set_home(self):
        self._dobot_set_postion(0,200,0.100,0) # 安全复位
        rospy.sleep(20)
        
        request = SetHOMECmdRequest()
        response = self.client_dobot_sethome.call(request)

        rospy.loginfo("机械臂复位相应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))

    def _dobot_set_SuctionCup(self,enable_ctrl:bool, suck:bool):
        request = SetEndEffectorSuctionCupRequest()
        request.enableCtrl = enable_ctrl
        request.suck = suck

        response = self.client_dobot_SuctionCup.call(request)
        rospy.loginfo("吸盘设置相应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))

    def __init__(self):
        rospy.init_node('leo_core', anonymous=True)

        # 设置相关客户端
        self.client_dobot_ptp_jump_params = rospy.ServiceProxy("/DobotServer/SetPTPJumpParams", SetPTPJumpParams, queue_size=10)
        self.client_dobot_ptp = rospy.ServiceProxy("/DobotServer/SetPTPCmd", SetPTPCmd, queue_size=10)
        self.client_dobot_sethome = rospy.ServiceProxy("/DobotServer/SetHOMECmd", SetHOMECmd, queue_size=10)
        self.client_dobot_SuctionCup = rospy.ServiceProxy("/DobotServer/SetEndEffectorSuctionCup",SetEndEffectorSuctionCup, queue_size=10)

        # 确保服务端正确启动
        self.client_dobot_ptp_jump_params.wait_for_service()
        self.client_dobot_ptp.wait_for_service() 
        self.client_dobot_sethome.wait_for_service()
        self.client_dobot_SuctionCup.wait_for_service


        # 初始化
        self._dobot_set_home() # 开始复位


if __name__ == "__main__":

    leo = LEOCore()
