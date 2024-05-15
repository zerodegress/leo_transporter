# demo_ws功能包介绍

## move_goal_control

### goal

* 运行如下指令

```shell
rosrun move_goal_control goal <x> <y> <angle>
```

其中x、y代表目标位置，angle为旋转角度（0～360）

## move_grab

### move_grab_node

```shell
rosrun move_grab node
```

每个标签对应的目标地点设置在goal数组

运行效果：快递送达至指定目标位置后，将会把/ok参数设置为1。
获取方法：
c++：ros::param::get("driver_is_arrive",ok);
python: ok = rospy.get_param("driver_is_arrive")

机械臂运行完成之后要将/ok参数设为0。
设置方法：
c++:ros::param::set("driver_is_arrive",0);
python:rospy.set_param("driver_is_arrive",0)