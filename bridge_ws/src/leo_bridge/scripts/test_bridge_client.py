#!/usr/bin/env python3
import rospy
import socket
import json

rospy.init_node('leo_bridge_client_test', anonymous=True)

sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)

sock.connect(('127.0.0.1', 5678))

while not rospy.is_shutdown():
    sock.send((json.dumps({ 'type': 'call', 'call': { 'path': '/DobotServer/SetPTPCmd', 'params': [0, 200, 0, 100, 0] } }) + '\n\n').encode('utf-8'))
    # sock.send((json.dumps({ 'type': 'call', 'call': { 'path': '/DobotServer/SetHOMECmd' } }) + '\n\n').encode('utf-8'))
    data = sock.recv(1024)
    if not data:
        print('not recv')
    else:
        pack = data.decode('utf-8')
        if json.loads(pack)['status'] == 'ok':
            print('server response ok')