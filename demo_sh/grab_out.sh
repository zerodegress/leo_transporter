#!/bin/bash
# 把东西拿出去向右转
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 0 0 false
rosservice call /DobotServer/SetPTPCmd -- 0 0 200 -20 0
sleep 4s
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 1 1 false
rosservice call /DobotServer/SetPTPCmd -- 1 0 200 100 0
sleep 4s
rosservice call /DobotServer/SetPTPCmd -- 1 200 0 100 0
sleep 4s
rosservice call /DobotServer/SetPTPCmd -- 1 300 0 -50 0
sleep 4s
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 0 0 false
rosservice call /DobotServer/SetPTPCmd -- 0 0 200 100 0
sleep 4s
