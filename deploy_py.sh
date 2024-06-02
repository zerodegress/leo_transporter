#!/bin/bash
BASE_DIR=$(dirname "$(readlink -f "$0")")
tar -zcf "$BASE_DIR/.cache/leo_py.tar.gz" -C "$BASE_DIR" leo_py
sshpass -p eaibot scp "$BASE_DIR/.cache/leo_py.tar.gz" eaibot@192.168.31.200:~/leo_transporter/
sshpass -p eaibot ssh eaibot@192.168.31.200 "
cd ~/leo_transporter/;
tar -zxf ./leo_py.tar.gz;
"