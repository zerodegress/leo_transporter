cmake_minimum_required(VERSION 3.0.2)
project(dobot_msgs)

find_package(catkin REQUIRED COMPONENTS
  std_msgs
  message_generation
)

add_message_files(
  FILES
)

add_service_files(
  FILES
  SetHOMECmd.srv
  SetPTPCmd.srv
  SetEndEffectorSuctionCup.srv
  SetPTPJumpParams.srv
  GetPose.srv
)

generate_messages(
  DEPENDENCIES
  std_msgs
)

catkin_package(
  CATKIN_DEPENDS
  std_msgs
)