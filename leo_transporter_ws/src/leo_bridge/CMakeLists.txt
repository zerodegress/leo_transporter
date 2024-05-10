cmake_minimum_required(VERSION 3.0.2)
project(leo_bridge)

find_package(catkin REQUIRED COMPONENTS
  rospy
)

catkin_package(
  CATKIN_DEPENDS rospy
)
include_directories(
  ${catkin_INCLUDE_DIRS}
)
catkin_install_python(PROGRAMS
  scripts/bridge.py
  scripts/test_bridge_client.py
  DESTINATION ${CATKIN_PACKAGE_BIN_DESTINATION}
)
