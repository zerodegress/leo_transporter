# 这是之前摆拍机械臂用过的妙妙脚本

确保有权限的情况下直接./xxx.sh就可以执行
setup.sh是配置机械臂PTP运动模式用的，不过一般没啥用

> PTP运动模式下机械臂执行的指令是把机械臂末端挪到目标点去
> 不过路径可以配置，一般是MOVJ（所有的关节会同时运作匀速移动），MOVL（直线移动）,JUMP(门形轨迹，就是先向上升然后平移过去再下降到目标点)

- `grab_in.sh`: 把东西从右边拿过来
- `grab_out.sh`: 把东西拿到右边去
- `reset.sh`: 把机械臂挪到一个安全的位置，在这之后再重置机械臂角度吧，不然他会卡死自己

DobotServer的调用规格和Magician Dobot API手册中的一致，你可以在小车上通过`rosservice info xxx`自行确认参数

/DobotServer/SetHOMECmd可以复位，但复位时机械臂的姿态不太对的话会直接卡死