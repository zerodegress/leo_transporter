#! /usr/bin/env python3
import rospy
import argparse

# 导入LEOCore核心
import os
import sys
path = os.path.abspath(".")
sys.path.insert(0,path + "/src/leo_core/scripts")
try:
    from leo_core import leo
except:
    rospy.logerr("无法正确调用leo_core")
    exit()
else:
    rospy.logdebug("正确导入leo_core")

parser = argparse.ArgumentParser(description="LEOCore参数配置")
parser.add_argument("--log_level", type=str, help="日志级别", default="INFO", choices=["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"],)
args = parser.parse_args()
leo.set_log_level(args.log_level)

def debug_running():
    leo._driver_position_wait() # 等待达到目标位置

    leo._dobot_set_position(1,0,200,100,0) # 抬起机械臂
    leo._dobot_set_position(1,200,0,100,0) # 转动机械臂到右侧
    rospy.sleep(5)
    leo._dobot_set_position(0,0,200,-20,0) # 机械臂调制正前方

    leo._driver_set_status_param(False) # 重置小车位置状态

    leo._driver_position_wait() # 等待达到目标位置

    leo._dobot_set_position(1,0,200,100,0) # 抬起机械臂
    leo._dobot_set_position(1,200,0,100,0) # 转动机械臂到右侧
    leo._dobot_set_position(0,300,0,50,0) # 转动机械臂到右侧伸出机械臂

def debug_track_apriltag():
    leo._dobot_set_position(0,200,0,100,0)
    while rospy.is_shutdown():
        leo._dobot_track_april_tag(1)
        rospy.sleep(0.1)
        rospy.loginfo("完成一次追踪")

if __name__ == "__main__":
    pass
    # while not rospy.is_shutdown():
    #     leo._driver_position_wait() # 等待达到目标位置
    #     main_msg = rospy.wait_for_message("target_to_dobot_point", TargetAprilTag)
    #     if main_msg.id != 0: 

    #         leo._dobot_track_april_tag(1)
    #         leo._dobot_set_position(7,0,0,-20,0)

    #         leo._dobot_set_position(0,0,200,-10,0) # 机械臂调制正前方准备吸取
    #         leo._dobot_set_SuctionCup(1,1)
    #         leo._dobot_set_position(1,0,200,100,0) # 抬起机械臂
    #         leo._dobot_set_position(1,200,0,100,0) # 转动机械臂到右侧
    #         leo._dobot_set_position(0,300,0,0,0) # 转动机械臂到右侧伸出机械臂
    #         leo._dobot_set_SuctionCup(0,1)
    #         leo._dobot_set_position(0,0,200,10,0) # 机械臂调制正前方
    #         leo._driver_position_wait_param_status(False) #恢复成flase
    #     else:
    #         leo._driver_position_wait_param_status(False) #恢复成flase
    