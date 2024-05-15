#!/usr/bin/env python3
import multiprocessing.connection
import rospy
import socket
import multiprocessing
import threading
import json
from geometry_msgs.msg import PoseStamped
from nav_msgs.msg import OccupancyGrid
from nav_msgs.srv import GetMap
from tf2_msgs.msg import TFMessage
from sensor_msgs.msg import CompressedImage
from dobot_msgs.srv import SetHOMECmd, SetPTPCmd

rospy.init_node('leo_bridge', anonymous=True)

#map_sub = rospy.Subscriber('/map', OccupancyGrid, lambda data: print(data))

class LeoRosNodeProxy:
    def __init__(self) -> None:
        self.__callid = 0
        self.__subs = {}

    def publish(self, path: str, type: type, data: any):
        rospy.Publisher(path, type).publish(data)

    def call(self, path: str, type: type, *args, **kwargs) -> any:
        return rospy.ServiceProxy(path, type).call(*args, **kwargs)
    
    def subscribe(self, path: str, type: type, callback):
        pair = self.__subs.get(path)
        if pair is None:
            def callall(data: any):
                pair = self.__subs.get(path)
                if pair is None:
                    return
                for callback in pair[1]:
                    callback(data)
            self.__subs[path] = rospy.Subscriber(path, type, callall), [callback]
            print('subscribed')
        else:
            pair[1].append(callback)



    def unsubscribe(self, path: str):
        if self.__subs.get(path) is not None:
            self.__subs.get(path)[0].unregister()

def pose_stamped_from_dict(data: dict) -> PoseStamped:
    pose_stamped = PoseStamped()
    pose_stamped.header.frame_id = data['header']['frame_id']
    pose_stamped.header.seq = data['header']['seq']
    pose_stamped.header.stamp.secs = data['header']['stamp']['secs']
    pose_stamped.header.stamp.nsecs = data['header']['stamp']['nsecs']
    pose_stamped.pose.position.x = data['pose']['position']['x']
    pose_stamped.pose.position.y = data['pose']['position']['y']
    pose_stamped.pose.position.z = data['pose']['position']['z']
    pose_stamped.pose.orientation.x = data['pose']['orientation']['x']
    pose_stamped.pose.orientation.y = data['pose']['orientation']['y']
    pose_stamped.pose.orientation.z = data['pose']['orientation']['z']
    pose_stamped.pose.orientation.w = data['pose']['orientation']['w']
    return pose_stamped

def tfmessage_to_dict(data: TFMessage) -> dict:
    return list(map(lambda data: {
        'header': {
            'seq': data.header.seq,
            'stamp': {
                'secs': data.header.stamp.secs,
                'nsecs': data.header.stamp.nsecs
            },
            'frame_id': data.header.frame_id,
        },
        'child_frame_id': data.header.frame_id
    }, data.transforms))

def compressed_image_to_dict(data: CompressedImage) -> dict:
    return {
        'header': {
            'frame_id': data.header.frame_id,
            'seq': data.header.seq,
            'stamp': {
                'secs': data.header.stamp.secs,
                'nsecs': data.header.stamp.nsecs
            }
        },
        'data': data.data,
        'format': data.format
    }

def occupancy_grid_to_dict(data: OccupancyGrid) -> dict:
    return {
        'header': {
            'frame_id': data.header.frame_id,
            'seq': data.header.seq,
            'stamp': {
                'secs': data.header.stamp.secs,
                'nsecs': data.header.stamp.nsecs
            }
        },
        'info': {
            'height': data.info.height,
            'width': data.info.width,
            'map_load_time': {
                'secs': data.info.map_load_time.secs,
                'nsecs': data.info.map_load_time.nsecs
            },
            'origin': {
                'orientation': {
                    'x': data.info.origin.orientation.x,
                    'y': data.info.origin.orientation.y,
                    'z': data.info.origin.orientation.z,
                    'w': data.info.origin.orientation.w
                },
                'position': {
                    'x': data.info.origin.position.x,
                    'y': data.info.origin.position.y,
                    'z': data.info.origin.position.z,
                }
            },
            'resolution': data.info.resolution,
        },
        'data': data.data,
    }

def encode_response(res: dict) -> bytes:
    return (json.dumps(res) + '\n\n').encode('utf-8')

def process_sc(sock: socket.socket, addr: any):
    proxy = LeoRosNodeProxy()
    is_upgraded = False
    def on_packet(packet_content: str):
        def process_req(req: dict):
            nonlocal is_upgraded
            if not is_upgraded:
                if req['type'] == 'call':
                    if req['call']['path'] == '/DobotServer/SetHOMECmd':
                        try:
                            res = proxy.call('/DobotServer/SetHOMECmd', SetHOMECmd)
                            sock.send(encode_response({
                                'status': 'ok', 
                                'result': { 
                                    'result': res.result, 
                                    'queuedCmdIndex': res.queuedCmdIndex 
                                } 
                            }))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                    elif req['call']['path'] == '/DobotServer/SetPTPCmd':
                        try:
                            res = proxy.call('/DobotServer/SetPTPCmd', SetPTPCmd, *(req['call']['params']))
                            sock.send(encode_response({
                                'status': 'ok', 
                                'result': { 
                                    'result': res.result, 
                                    'queuedCmdIndex': res.queuedCmdIndex 
                                } 
                            }))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                    elif req['call']['path'] == '/static_map':
                        try:
                            res = proxy.call('/static_map', GetMap, *(req['call']['params']))
                            sock.send(encode_response({
                                'status': 'ok', 
                                'result': { 
                                    'map': occupancy_grid_to_dict(res.map) 
                                } 
                            }))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                    else:
                        sock.send(encode_response({
                            'status': 'err', 
                            'msg': 'unknown call path' 
                        }))
                elif req['type'] == 'publish':
                    if req['publish']['path'] == '/move_base_simple/goal':
                        try:
                            proxy.publish('/move_base_simple/goal', PoseStamped, pose_stamped_from_dict(req['publish']['data']))
                            sock.send(encode_response({
                                'status': 'ok',  
                            }))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'publish failed due to "{}"'.format(e) 
                            }))
                    else:
                        sock.send(encode_response({
                            'status': 'err', 
                            'msg': 'unknown call path' 
                        }))
                elif req['type'] == 'upgrade':
                    sock.send(encode_response({
                        'status': 'ok', 
                    }))
                    is_upgraded = True
                elif req['type'] == 'hello':
                    sock.send(encode_response({
                        'status': 'ok' 
                    }))
                else:
                    sock.send(encode_response({
                        'status': 'err', 
                        'msg': 'unknown type' 
                    }))
            else:
                if req['type'] == 'subscribe':
                    if req['subscribe']['path'] == '/map':
                        def on_data(data: OccupancyGrid):
                            try:
                                sock.send(encode_response({
                                    'status': 'ok',
                                    'subscription': {
                                        'path': '/map',
                                        'data': occupancy_grid_to_dict(data)
                                    }
                                }))
                            except:
                                print('subscription send failed')
                        sock.send(encode_response({
                            'status': 'ok',
                            'seq': req['seq'],
                        }))
                        rospy.Subscriber('/map', OccupancyGrid, on_data)
                    elif req['subscribe']['path'] == '/usb_cam/image_correct/compressed':
                        def on_data(data: OccupancyGrid):
                            try:
                                sock.send(encode_response({
                                    'status': 'ok',
                                    'subscription': {
                                        'path': '/usb_cam/image_correct/compressed',
                                        'data': compressed_image_to_dict(data)
                                    }
                                }))
                            except:
                                print('subscription send failed')
                        sock.send(encode_response({
                            'status': 'ok',
                            'seq': req['seq'],
                        }))
                        rospy.Subscriber('/usb_cam/image_correct/compressed', CompressedImage, on_data)
                    elif req['subscribe']['path'] == '/tf':
                        def on_data(data: TFMessage):
                            try:
                                sock.send(encode_response({
                                    'status': 'ok',
                                    'subscription': {
                                        'path': '/tf',
                                        'data': tfmessage_to_dict(data)
                                    }
                                }))
                            except:
                                print('subscription send failed')
                        sock.send(encode_response({
                            'status': 'ok',
                            'seq': req['seq'],
                        }))
                        rospy.Subscriber('/tf', TFMessage, on_data)
                    elif req['subscribe']['path'] == '/tf_static':
                        def on_data(data: TFMessage):
                            try:
                                sock.send(encode_response({
                                    'status': 'ok',
                                    'subscription': {
                                        'path': '/tf_static',
                                        'data': tfmessage_to_dict(data)
                                    }
                                }))
                            except:
                                print('subscription send failed')
                        sock.send(encode_response({
                            'status': 'ok',
                            'seq': req['seq'],
                        }))
                        rospy.Subscriber('/tf_static', TFMessage, on_data)
                    else:
                        sock.send(encode_response({
                            'status': 'err',
                            'msg': 'unknown path'
                        }))
        data = {}
        try:
            data = dict(json.loads(packet_content))
        except json.JSONDecodeError as e:
            if e is json.JSONDecodeError:
                print('error: {}'.format(e))
                return
        process_req(data)

    def handle_req():
        cache = ''
        while not rospy.is_shutdown():
            while not (cache.isspace() or cache == ''):
                if cache.find('\n\n') != -1:
                    [pack, cache] = cache.split('\n\n', 1)
                    on_packet(pack)
            try:
                data = sock.recv(1024)
            except:
                print('connection closed') 
                break
            if not data:
                print('no more data') 
                sock.close()
                break
            else:
                cache += data.decode('utf-8')
    handle_req()

def bridge_server():
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.bind(('127.0.0.1', 5678))
    sock.listen(4)

    def on_shutdown():
        sock.close()
    rospy.on_shutdown(on_shutdown)

    while not rospy.is_shutdown():
        try:
            sock_srv, addr = sock.accept()
        except:
            print('server closed')
            break
        proc = threading.Thread(target=process_sc,args=(sock_srv, addr))
        proc.start()

bridge_server()