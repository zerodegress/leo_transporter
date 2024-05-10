#!/bin/bash
BASE_DIR=$(dirname "$(readlink -f "$0")")
test -d "$BASE_DIR/.cache" || mkdir "$BASE_DIR/.cache"

tar -zcf "$BASE_DIR/.cache/bridge_ws.tar.gz" "./bridge_ws"
sshpass -p eaibot scp "$BASE_DIR/.cache/bridge_ws.tar.gz" eaibot@192.168.31.200:~/leo_transporter/

cargo build --target=x86_64-unknown-linux-musl --release
sshpass -p eaibot scp "$BASE_DIR/target/x86_64-unknown-linux-musl/release/leo_drive_test" eaibot@192.168.31.200:~/leo_transporter/

sshpass -p eaibot ssh eaibot@192.168.31.200 "
cd leo_transporter; 
test -d ./bridge_ws && rm -r ./bridge_ws/*; 
tar -zxf ./bridge_ws.tar.gz; 
cd ~/leo_transporter/bridge_ws; 
test -d build && rm -r build;
test -d devel && rm -r devel; 
source /opt/ros/kinetic/setup.sh; 
catkin_make"