#!/usr/bin/env python3

import rospy
import geometry_msgs.msg
from tf.transformations import quaternion_from_euler

from dobot_msgs.srv import SetPTPJumpParams, SetPTPJumpParamsRequest, SetPTPCmd, SetPTPCmdRequest, SetHOMECmd, SetHOMECmdRequest, SetEndEffectorSuctionCup, SetEndEffectorSuctionCupRequest, GetPose
from move_grab.msg import TargetAprilTag

class LEOCore:
    # 参数设置区
    dobot_error = 0.1 # 机械臂误差
    apriltag_rate = 1000 # AprilTag坐标系转换比例( AprilTag：单位m，机械臂：单位mm)
    grab_height = 10 # 机械臂抓取高度

    def _dobot_set_ptp_jump_params(self, jump_height:float, z_limit:float):
        request = SetPTPJumpParamsRequest()
        request.jumpHeight = jump_height
        request.zLimit = z_limit
        # request.isQueued = False # 默认为Flase
        rospy.loginfo("机械臂JUMP模式参数设置：抬升高度：{}，最大抬升高度：{}".format(jump_height,z_limit))

        response = self.client_dobot_ptp_jump_params.call(request)
        rospy.loginfo("机械臂JUMP模式参数设置响应：{}".format(response))

    def _dobot_set_position(self, ptpMode:int, x:float, y:float, z:float, r:float = 0.0):
        now_x, now_y, now_z, now_r, now_angle = self._dobot_get_position()
        # 构造请求
        request = SetPTPCmdRequest()
        request.ptpMode = ptpMode
        request.x = x
        request.y = y
        request.z = z
        request.r = r
        rospy.logdebug("机械臂位置设置请求参数：ptpMode：{}，({},{},{},{})".format(ptpMode,x,y,z,r))

        # 发送请求
        response = self.client_dobot_ptp.call(request)
        rospy.logdebug("机械臂位置设置请求响应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))
        
        # 0-2：笛卡尔坐标
        if ptpMode in [0,1,2]:
            self._dobot_position_wait(True,x,y,z,r)
        # 3-5：关节坐标
        elif ptpMode in [3,4,5]:
            self._dobot_position_wait(False,x,y,z,r)
        # 6：关节坐标增量
        elif ptpMode == 6:
            x += now_angle[0]
            y += now_angle[1]
            z += now_angle[2]
            r += now_angle[3]
            self._dobot_position_wait(False,x,y,z,r)
        # 7-9：笛卡尔坐标增量
        elif ptpMode in [7,8,9]:
            x += now_x
            y += now_y
            z += now_z
            r += now_r
            self._dobot_position_wait(True,x,y,z,r)
        else:
            rospy.logerr("ptpMode数值错误，传入数值：{}".format(ptpMode))

    def _dobot_set_home(self):
        self._dobot_set_position(0,200,0,100,0) # 安全复位
        
        request = SetHOMECmdRequest()
        response = self.client_dobot_sethome.call(request)

        rospy.logdebug("机械臂复位相应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))

    def _dobot_set_SuctionCup(self,enable_ctrl:bool, suck:bool):
        request = SetEndEffectorSuctionCupRequest()
        request.enableCtrl = enable_ctrl
        request.suck = suck

        response = self.client_dobot_SuctionCup.call(request)
        rospy.logdebug("吸盘设置相应：结果：{}；队列：{}".format(response.result,response.queuedCmdIndex))

    def _dobot_get_position(self):
        response = self.client_dobot_get_pose.call()
        rospy.logdebug("机械臂当前位置：({},{},{},{})".format(response.x,response.y,response.z,response.r))
        rospy.logdebug("机械臂当前关节角度：({},{},{},{})".format(response.jointAngle[0],response.jointAngle[1],response.jointAngle[2],response.jointAngle[3]))
        return response.x, response.y, response.z, response.r, response.jointAngle

    # 等待机械臂当前位置与发布位置小于误差
    # XYZmod:bool = True -> 笛卡尔坐标系 False -> 关节坐标系
    def _dobot_position_wait(self, XYZmod:bool, expected_x:float, expected_y:float, expected_z:float, expected_r:float):
        while not rospy.is_shutdown():
            now_x, now_y, now_z, now_r, now_angle = self._dobot_get_position()
            if XYZmod: # 笛卡尔坐标系
                if abs(now_x-expected_x) < self.dobot_error and abs(now_y-expected_y) < self.dobot_error and abs(now_z-expected_z) < self.dobot_error and abs(now_r-expected_r) < self.dobot_error:
                    break
            else: # 关节坐标系
                if abs(now_angle[0]-expected_x) < self.dobot_error and abs(now_angle[1]-expected_y) < self.dobot_error and abs(now_angle[2]-expected_z) < self.dobot_error and abs(now_angle[3]-expected_r) < self.dobot_error:
                    break
            rospy.sleep(0.1)

    # 判断小车位置是否到达目标位置 True->到达 False->未到达
    def _driver_get_status(self):
        driver_is_arrive = rospy.get_param("driver_is_arrive")
        rospy.logdebug("小车位置是否到达：{}".format(driver_is_arrive))
        return driver_is_arrive
    
    def _driver_set_status(self, status):
        if status:
            rospy.set_param("driver_is_arrive",True)
            rospy.logdebug("参数服务器driver_is_arrive设置为True")
        else:
            rospy.set_param("driver_is_arrive",False)
            rospy.logdebug("参数服务器driver_is_arrive设置为False")

    # 根据ROS参数服务器判断小车位置是否到达目标位置
    def _driver_position_wait_param_status(self):
        while not rospy.is_shutdown():
            if self._driver_get_status():
                break
            rospy.sleep(0.1)
            
    def drive_get_position(self):
        pass

    def _driver_position_wait(self, x:float, y:float, z:float = 0.0, angle:float = 0.0):
        pass

    # 设置小车目标位置
    # 单位：x、y、z:米(m) angle:度(°)
    def _driver_set_position(self, x:float, y:float, z:float = 0.0, angle:float = 0.0):

        quat = quaternion_from_euler(0, 0, angle / 57.3)

        driver_pose_msg = geometry_msgs.msg.PoseStamped()
        # Header
        driver_pose_msg.header.stamp = rospy.Time.now()
        driver_pose_msg.header.frame_id = "map"
        # Pose-Position位置
        driver_pose_msg.pose.position.x = x
        driver_pose_msg.pose.position.y = y
        driver_pose_msg.pose.position.z = z
        # Pose-Orientation方向
        driver_pose_msg.pose.orientation.x = quat[0]
        driver_pose_msg.pose.orientation.y = quat[1]
        driver_pose_msg.pose.orientation.z = quat[2]
        driver_pose_msg.pose.orientation.w = quat[3]

        # 发布消息
        self.driver_pose_pub.publish(driver_pose_msg)
        rospy.sleep(0.1)
        self.driver_pose_pub.publish(driver_pose_msg)
        rospy.loginfo("小车目标位置设置：({},{},{})，朝向：{}".format(x,y,z,angle))
        #self._driver_position_wait()

    def _april_tag_get_position(self, tag_id:int):
        x, y, z = 0, 0, 0
        msg = rospy.wait_for_message("target_to_dobot_point", TargetAprilTag)
    
        if msg.id == tag_id:
            x = msg.pose.point.x * self.apriltag_rate
            y = msg.pose.point.y * self.apriltag_rate
            z = msg.pose.point.z * self.apriltag_rate
        return x, y, z
            
    def _dobot_track_april_tag(self, tag_id:int):
        x, y, _ = self._april_tag_get_position(tag_id)
        z = self.grab_height
        if x == 0 and y == 0:
            rospy.logwarn("未检测到AprilTag{}目标".format(tag_id))
        else:
            rospy.logdebug("AprilTag{}目标位置：({},{},{})".format(tag_id,x,y,z))
            self._dobot_set_position(2,x,y,z,0)

    def __init__(self):
        rospy.init_node("LEOCore", anonymous=True)

        # 设置相关发布者
        self.driver_pose_pub = rospy.Publisher("/move_base_simple/goal", geometry_msgs.msg.PoseStamped, queue_size=10)

        # 设置相关客户端
        self.client_dobot_ptp_jump_params = rospy.ServiceProxy("/DobotServer/SetPTPJumpParams", SetPTPJumpParams)
        self.client_dobot_ptp = rospy.ServiceProxy("/DobotServer/SetPTPCmd", SetPTPCmd)
        self.client_dobot_sethome = rospy.ServiceProxy("/DobotServer/SetHOMECmd", SetHOMECmd)
        self.client_dobot_SuctionCup = rospy.ServiceProxy("/DobotServer/SetEndEffectorSuctionCup",SetEndEffectorSuctionCup)
        self.client_dobot_get_pose = rospy.ServiceProxy("/DobotServer/GetPose", GetPose)

        # 确保服务端正确启动
        self.client_dobot_ptp_jump_params.wait_for_service()
        self.client_dobot_ptp.wait_for_service() 
        self.client_dobot_sethome.wait_for_service()
        self.client_dobot_SuctionCup.wait_for_service
        self.client_dobot_get_pose.wait_for_service()

        # 初始化
        self._dobot_set_ptp_jump_params(20.0,200.0)
        self._dobot_set_home() # 开始复位
        rospy.sleep(25) # 等待机械臂复位完成
        self._driver_set_status(False) # 默认设置状态Flase
        self._dobot_set_position(0,0,200,0,0) # 机械臂调制正前方
        rospy.loginfo("LEOCore初始化成功！")


if __name__ == "__main__":
    leo = LEOCore()
          
    while not rospy.is_shutdown():
        leo._driver_position_wait() # 等待达到目标位置
        main_msg = rospy.wait_for_message("target_to_dobot_point", TargetAprilTag)
        if main_msg.id != 0: 

            leo._dobot_track_april_tag(1)
            leo._dobot_set_position(7,0,0,-20,0)

            # leo._dobot_set_position(0,0,200,-10,0) # 机械臂调制正前方准备吸取
            leo._dobot_set_SuctionCup(1,1)
            leo._dobot_set_position(1,0,200,100,0) # 抬起机械臂
            leo._dobot_set_position(1,200,0,100,0) # 转动机械臂到右侧
            leo._dobot_set_position(0,300,0,0,0) # 转动机械臂到右侧伸出机械臂
            leo._dobot_set_SuctionCup(0,1)
            leo._dobot_set_position(0,0,200,10,0) # 机械臂调制正前方
            leo._driver_set_status(False) #恢复成flase
        else:
            leo._driver_set_status(False) #恢复成flase