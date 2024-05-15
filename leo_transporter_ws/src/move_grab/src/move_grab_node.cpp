#include "ros/ros.h"
#include "move_grab/AprilTagDetectionArray.h"
#include <geometry_msgs/PoseStamped.h>
#include <std_msgs/Empty.h>
#include <tf2/LinearMath/Quaternion.h>
#include <tf2/LinearMath/Matrix3x3.h>
#include <signal.h>

/*
goal数组每三个代表一个tag的目标地点和位资
例子：const int goal[]={3,-1,180};
3代表x坐标，-1代表y坐标，180代表位资（0～360）
*/
const int goal[]={0,0,0,\
3,-1,180};
ros::Publisher pose_pub;
geometry_msgs::PoseStamped pose_msg;
int tag_id=0;//避免因为一直发布同一个话题导致卡着


static char first=1;//用来确定小车是否刚刚启动
static char new_goal=0;//用来确定小车是否有新的目标
static bool ok=false;

/*
@note:ctrl+c信号函数
*/
void sigintHandler(int sig) {
    ROS_INFO("Shutting down...");
    ros::NodeHandle nh;
    ros::Publisher cancel_pub = nh.advertise<geometry_msgs::PoseStamped>("/move_base_simple/goal", 10);
    geometry_msgs::PoseStamped pose_msg;
    cancel_pub.publish(pose_msg);
    ros::shutdown();

}

/*
@note:订阅apriltag话题，从而发布目标位置信息
*/
void tagDetectionCallback(const move_grab::AprilTagDetectionArray::ConstPtr& msg)
{
    ros::param::get("driver_is_arrive",ok);
    if(ok==false)
    {
        // ROS_INFO("set false");
    for(const auto& detection : msg->detections)
    {
        if(tag_id != detection.id[0])
        {
            tag_id = detection.id[0];
        }
        else
        {
            return ;
        }
        ROS_INFO("Detected tag with ID: %d", tag_id);

        
        // 创建一个 geometry_msgs/PoseStamped 消息
        
        tf2::Quaternion quat;
                // 设置消息的时间戳
        pose_msg.header.stamp = ros::Time::now();
        // 设置消息的坐标系
        pose_msg.header.frame_id = "map"; // 假设位姿信息在地图坐标系下
        // 设置位置信息
        pose_msg.pose.position.x = goal[tag_id*3]; // x 坐标
        pose_msg.pose.position.y = goal[tag_id*3+1]; // y 坐标
        pose_msg.pose.position.z = 0.0; // z 坐标
        quat.setRPY(0,0,goal[tag_id*3+2]/57.3);
        // 设置朝向信息
        pose_msg.pose.orientation.x = quat.x();
        pose_msg.pose.orientation.y = quat.y();
        pose_msg.pose.orientation.z = quat.z();
        pose_msg.pose.orientation.w = quat.w(); // 假设朝向为默认朝向
        // 发布消息
        pose_pub.publish(pose_msg);
        
        ROS_INFO("ID: %d", tag_id);
        ROS_INFO("Published pose: [x: %.2f, y: %.2f, pose: %.2f]", pose_msg.pose.position.x, pose_msg.pose.position.y, pose_msg.pose.orientation.w);
        first=0;
        new_goal=1;
        // sleep(1);
        

    }
    }
}


/*
@note:目标位置和当前位置对比
*/
void robotPoseCallback(const geometry_msgs::Pose::ConstPtr& msg)
{

    double x = msg->position.x;
    double y = msg->position.y;
    double z = msg->position.z;

    // ROS_INFO("Current Robot Pose: x=%f, y=%f, z=%f", x, y, z);
    // ROS_INFO("ID: %d", tag_id);
    if(((msg->position.x <= pose_msg.pose.position.x+0.1) && (msg->position.x >= pose_msg.pose.position.x-0.1) )&&\
     ((msg->position.y <= pose_msg.pose.position.y+0.1) && (msg->position.y >= pose_msg.pose.position.y-0.1) ) &&\
     ((msg->orientation.x <= pose_msg.pose.orientation.x+0.1) && (msg->orientation.x >= pose_msg.pose.orientation.x-0.1) ) &&\
      ((msg->orientation.y <= pose_msg.pose.orientation.y+0.1) && (msg->orientation.y >= pose_msg.pose.orientation.y-0.1) ) &&\
      ((msg->orientation.z <= pose_msg.pose.orientation.z+0.1) && (msg->orientation.z >= pose_msg.pose.orientation.z-0.1) ) &&\
      ((msg->orientation.w <= pose_msg.pose.orientation.w+0.1) && (msg->orientation.w >= pose_msg.pose.orientation.w-0.1) ) &&\
      (first == 0) && (new_goal == 1))
    {
        // sleep(5);
        ROS_INFO("driver_is_arrive");
        ros::param::set("driver_is_arrive",true);
        new_goal=0;
        // sleep(5);
    }
}

int main(int argc, char **argv)
{
    ros::init(argc, argv, "tag_detection_listener");
    ros::NodeHandle n;

    ros::param::set("driver_is_arrive",ok);//用来确定小车是否到达目标位置

    pose_pub = n.advertise<geometry_msgs::PoseStamped>("/move_base_simple/goal", 10);

    ros::Subscriber sub = n.subscribe("/tag_detections", 1000, tagDetectionCallback);
     ros::Subscriber sub_robot = n.subscribe("/robot_pose", 10, robotPoseCallback);

    signal(SIGINT, sigintHandler);
    ros::spin();
    return 0;
}