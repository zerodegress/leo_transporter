#!/bin/bash
BASE_DIR=$(dirname "$(readlink -f "$0")")

sshpass -p eaibot scp -r "$BASE_DIR/launch" eaibot@192.168.31.200:~/leo_transporter/