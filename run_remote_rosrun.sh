#!/bin/bash

sshpass -p eaibot ssh eaibot@192.168.31.200 "source /opt/ros/kinetic/setup.sh; rosrun $1 $2"