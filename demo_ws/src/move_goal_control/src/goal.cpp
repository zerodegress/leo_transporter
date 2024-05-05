#include <ros/ros.h>
#include <tf2/LinearMath/Quaternion.h>
#include <tf2/LinearMath/Matrix3x3.h>
#include <cstdlib>
#include <geometry_msgs/PoseStamped.h>
#include <std_msgs/Empty.h>
#include <signal.h>


bool g_running = true;

void sigintHandler(int sig) {
    ROS_INFO("Shutting down...");
    ros::NodeHandle nh;
    ros::Publisher cancel_pub = nh.advertise<geometry_msgs::PoseStamped>("/move_base_simple/goal", 10);
    geometry_msgs::PoseStamped pose_msg;
    cancel_pub.publish(pose_msg);
    g_running = false;

}


int main(int argc, char** argv) {
    // 初始化 ROS 节点
    ros::init(argc, argv, "pose_publisher");

    if (argc != 4) {
        ROS_ERROR("Usage: move_goal goal <x-number> <y-number> <pose-number>");
        return 1;
    }
    
    // 创建 ROS 句柄
    ros::NodeHandle nh;

    // 创建一个 Publisher，发布 geometry_msgs/PoseStamped 消息到名为 "/pose" 的话题上
    ros::Publisher pose_pub = nh.advertise<geometry_msgs::PoseStamped>("/move_base_simple/goal", 10);


    signal(SIGINT, sigintHandler);

    // 设置循环的频率为 1Hz
    ros::Rate loop_rate(1);
    // 创建一个 geometry_msgs/PoseStamped 消息
    geometry_msgs::PoseStamped pose_msg;
    tf2::Quaternion quat;

    while (ros::ok() && g_running) {
        
        // 设置消息的时间戳
        pose_msg.header.stamp = ros::Time::now();

        // 设置消息的坐标系
        pose_msg.header.frame_id = "map"; // 假设位姿信息在地图坐标系下

        // 设置位置信息
        pose_msg.pose.position.x = std::atoi(argv[1]); // x 坐标
        pose_msg.pose.position.y = std::atoi(argv[2]); // y 坐标
        pose_msg.pose.position.z = 0.0; // z 坐标


        quat.setRPY(0,0,std::atoi(argv[3])/57.3);
        // 设置朝向信息
        pose_msg.pose.orientation.x = quat.x();
        pose_msg.pose.orientation.y = quat.y();
        pose_msg.pose.orientation.z = quat.z();
        pose_msg.pose.orientation.w = quat.w(); // 假设朝向为默认朝向

        // 发布消息
        pose_pub.publish(pose_msg);

        // 输出发布的消息内容
        ROS_INFO("Published pose: [x: %.2f, y: %.2f, pose: %.2f]", pose_msg.pose.position.x, pose_msg.pose.position.y, pose_msg.pose.orientation.w);

        // 按照设置的频率延时
        loop_rate.sleep();
    }

    return 0;
}
