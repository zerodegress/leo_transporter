#include <ros/ros.h>
#include <tf2/LinearMath/Quaternion.h>
#include <tf2/LinearMath/Matrix3x3.h>
#include <cstdlib>
#include <geometry_msgs/PoseWithCovarianceStamped.h>
#include <std_msgs/Empty.h>
#include <signal.h>


void sigintHandler(int sig) {
    ROS_INFO("Shutting down...");
    ros::shutdown();

}


int main(int argc, char** argv) 
{
    ros::init(argc, argv, "pose_init_publisher");

    if (argc != 4) {
        ROS_ERROR("Usage: move_goal init <x-number> <y-number> <pose-number>");
        return 1;
    }
    
    ros::NodeHandle nh;
    ros::Publisher pose_pub = nh.advertise<geometry_msgs::PoseWithCovarianceStamped>("/initialpose", 1);
    signal(SIGINT, sigintHandler);

    // 设置循环的频率为 1Hz
    ros::Rate loop_rate(1);
    // 创建一个 geometry_msgs/PoseStamped 消息
    geometry_msgs::PoseWithCovarianceStamped pose_msg;
    tf2::Quaternion quat;


    while (ros::ok()) 
    {
        
        // 设置消息的时间戳
        pose_msg.header.stamp = ros::Time::now();

        // 设置消息的坐标系
        pose_msg.header.frame_id = "map";

        // 设置位置信息
        pose_msg.pose.pose.position.x = std::atoi(argv[1]); // x 坐标
        pose_msg.pose.pose.position.y = std::atoi(argv[2]); // y 坐标
        pose_msg.pose.pose.position.z = 0.0; // z 坐标


        quat.setRPY(0,0,std::atoi(argv[3])/57.3);
        // 设置朝向信息
        pose_msg.pose.pose.orientation.x = quat.x();
        pose_msg.pose.pose.orientation.y = quat.y();
        pose_msg.pose.pose.orientation.z = quat.z();
        pose_msg.pose.pose.orientation.w = quat.w(); // 假设朝向为默认朝向

        // 发布消息
        pose_pub.publish(pose_msg);

        // 输出发布的消息内容
        ROS_INFO("Published init pose: [x: %.2f, y: %.2f, pose: %.2f]", pose_msg.pose.pose.position.x, pose_msg.pose.pose.position.y, pose_msg.pose.pose.orientation.w);

        // 按照设置的频率延时
        loop_rate.sleep();
    }


    return 0;
}


