#!/bin/bash

./deploy.sh
./run_remote_roslaunch dashgo_nav gmappint_imu.launch &
dashgo=$!
./run_remote_roslaunch visual_grab visual_grab.launch &
visual_grab=$!
./run_remote.sh leo_js/serve &
leojs_server=$!

trap 'kill -SIGINT $dashgo $visual_grab $leojs_server; exit' INT

wait $dashgo
wait $visual_grab
wait $leojs_server