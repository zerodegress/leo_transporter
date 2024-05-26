# LEO Transporter

## leo_transporter_ws

catkin工作空间，其下放置所有本项目的ROS包

## demo_sh

之前摆拍时用到的脚本，可以作为参考

## leo_js

JS相关

部署需求：已安装`nodejs`和`pnpm`
使用`deploy_js.sh`来单独部署，
部署后运行`leo_transporter/leo_js/serve`来运行leojs_server服务，其网址为[http://192.168.31.200:5679]

## leo_rust

RUST相关
部署需求：已安装`rustup`并配置整套rust工具链
使用`deploy_rust.sh`来单独部署

## knowledge

一些已知的关于leo和机械臂的知识