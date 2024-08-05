#!/bin/bash
# 安全复位
# 调用完这个再调用 rosservice call /DobotServer/SetHOMECmd 确保角度复位
rosservice call /DobotServer/SetPTPCmd -- 0 200 0 100 0
sleep 4s
