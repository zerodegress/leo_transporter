# LEO Core控制核心
**基于已有话题二次封装方便调用**
使用方法：在主函数中实例化对象并直接操控实例化的对象

# 功能说明
## 机械臂相关
### 设置机械臂JUMP模式下抬升高度和最大抬升高度
- 函数名：_dobot_set_ptp_jump_params
- 参数：
    - 抬升高度jump_height
        - 类型：float
    - 最大抬升高度z_limit
        - 类型：float

### 设置机械臂位置
- 函数名：_dobot_set_postion
- 参数：
    - 运动方式ptpMode
        - 类型：int
        - 可选项
            - 0：JUMP模式，（x,y,z,r）为笛卡尔坐标系下的目标点坐
            - 1：MOVJ模式，（x,y,z,r）为笛卡尔坐标系下的目标点坐标
            - 2：MOVL 模式，（x,y,z,r）为笛卡尔坐标系下的目标点坐标
            - 3：JUMP 模式，（x,y,z,r）为关节坐标系下的目标点坐标
            - 4：MOVJ 模式，（x,y,z,r）为关节坐标系下的目标点坐标
            - 5：MOVL 模式，（x,y,z,r）为关节坐标系下的目标点坐标
            - 6：MOVJ 模式，（x,y,z,r）为关节坐标系下的坐标增量
            - 7：MOVL 模式，（x,y,z,r）为笛卡尔坐标系下的坐标增量
            - 8：MOVJ 模式，（x,y,z,r）为笛卡尔坐标系下的坐标增
            - 9：JUMP 模式，平移时运动模式为 MOVL。（x,y,z,r）为笛卡尔坐标系下的坐标增量
    - x
        - 类型：float
    - y
        - 类型：float
    - z
        - 类型：float

### 机械臂复位回零功能
- 函数名：_dobot_set_home
- 参数：无
- 其他说明：无需额外设置安全复位位置，默认先调用dobot_set_postion(0,200,0.100,0)回到安全位置

### 气泵设置
- 函数名：_dobot_set_SuctionCup
- 参数：
    - 气泵使能enable_ctrl
        - 类型：bool
    - 气泵吸气或吹气suck
        - 类型：bool
        - 说明：false->吹气 ->吸气

# 依赖说明
1. rospy
2. std_msgs（暂未使用）
3. moveit：位置`moveit_ws/src/moveit`，主要使用SRV自定义参数

# 更新日志：
1. 2024-5-3：更新_dobot_set_postion、_dobot_set_postion、_dobot_set_home三种方法，**未经测试**
2. 2024-5-3：更新_dobot_set_ptp_jump_params，**未经测试**