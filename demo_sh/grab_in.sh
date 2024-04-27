#!/bin/bash
# 向右转把东西拿到盘上
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 0 0 false
rosservice call /DobotServer/SetPTPCmd -- 0 200 0 100 0
sleep 4s
rosservice call /DobotServer/SetPTPCmd -- 0 300 0 50 0
sleep 4s
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 1 1 false
rosservice call /DobotServer/SetPTPCmd -- 2 300 0 100 0
sleep 4s
rosservice call /DobotServer/SetPTPCmd -- 1 0 200 100 0
sleep 4s 
rosservice call /DobotServer/SetPTPCmd -- 0 0 200 -20 0
sleep 4s
rosservice call /DobotServer/SetEndEffectorSuctionCup -- 0 0 false
sleep 4s
rosservice call /DobotServer/SetPTPCmd -- 2 0 200 100 0
sleep 4s
