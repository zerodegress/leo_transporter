#!/usr/bin/env python3
from typing import Tuple
import rospy
import socket
import json

cache = ''
rospy.init_node('leo_bridge_client_test', anonymous=True)

def encode_response(res: dict) -> bytes:
    return (json.dumps(res) + '\n\n').encode('utf-8')

def recv_msg(sock: socket.socket, cache: str='') -> Tuple[str, dict]:
    while not rospy.is_shutdown():
        data = sock.recv(1024)
        if not data:
            sock.close()
            print('no more data')
        else:
            cache += data.decode('utf-8')
        if cache.find('\n\n') != -1:
            [pack, cache] = cache.split('\n\n', maxsplit=1)
            return (cache, json.loads(pack))
        
def request(sock: socket.socket, req: dict, cache: str='') -> dict:
    sock.send(encode_response(req))
    return recv_msg(sock)


sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)

sock.connect(('127.0.0.1', 5678))

rospy.on_shutdown(lambda: sock.close())

cache, msg = request(sock, {
    'type': 'upgrade'
}, cache=cache)

if msg['status'] != 'ok':
    print('upgrade failed')
    exit()

sock.send(encode_response({
    'type': 'subscribe',
    'subscribe': {
        'path': '/map',
        'seq': 0,
    }
}))

while not rospy.is_shutdown():
    # sock.send((json.dumps({ 'type': 'call', 'call': { 'path': '/DobotServer/SetPTPCmd', 'params': [0, 200, 0, 100, 0] } }) + '\n\n').encode('utf-8'))
    # sock.send((json.dumps({ 'type': 'call', 'call': { 'path': '/DobotServer/SetHOMECmd' } }) + '\n\n').encode('utf-8'))
    try:
        cache, msg = recv_msg(sock, cache=cache)
    except:
        print('closed')
        break
    print('----------------------------')
    if msg['status'] == 'ok':
        print('server response ok')
    if msg.get('subscription') is not None:
        print('server response subscription')
    if msg.get('seq') == 0:
        print('server response seq')