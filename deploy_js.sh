#!/bin/bash
BASE_DIR=$(dirname "$(readlink -f "$0")")
pnpm run build
test -d "$BASE_DIR/.cache" || mkdir -p "$BASE_DIR/.cache"
tar -zcf "$BASE_DIR/.cache/leo_js.tar.gz" -C "$BASE_DIR" leo_js/dist
sshpass -p eaibot scp "$BASE_DIR/.cache/leo_js.tar.gz" eaibot@192.168.31.200:~/leo_transporter/
sshpass -p eaibot ssh eaibot@192.168.31.200 "
cd ~/leo_transporter/;
tar -zxf ./leo_js.tar.gz;
"