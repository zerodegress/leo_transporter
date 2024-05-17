#!/usr/bin/env python3
import multiprocessing.connection
import rospy
import socket
import multiprocessing
import threading
import json
from geometry_msgs.msg import PoseStamped, Transform, TransformStamped
from nav_msgs.msg import OccupancyGrid
from nav_msgs.srv import GetMap
from tf2_msgs.msg import TFMessage
from sensor_msgs.msg import CompressedImage
from dobot_msgs.srv import SetHOMECmd, SetPTPCmd

rospy.init_node('leo_bridge', anonymous=True)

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

def transform_to_dict(data: Transform) -> dict:
    return {
        'translation': {
            'x': data.translation.x,
            'y': data.translation.y,
            'z': data.translation.z
        },
        'rotation': {
            'x': data.rotation.x,
            'y': data.rotation.y,
            'z': data.rotation.z,
            'w': data.rotation.w
        }
    }

def transform_stamped_to_dict(data: TransformStamped) -> dict:
    return {
        'header': {
            'seq': data.header.seq,
            'stamp': {
                'secs': data.header.stamp.secs,
                'nsecs': data.header.stamp.nsecs
            },
            'frame_id': data.header.frame_id,
        },
        'child_frame_id': data.child_frame_id,
        'transform': transform_to_dict(data.transform)
    }

def tfmessage_to_dict(data: TFMessage) -> dict:
    return list(map(transform_stamped_to_dict, data.transforms))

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
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                            return True
                        sock.send(encode_response({
                            'status': 'ok', 
                            'result': { 
                                'result': res.result, 
                                'queuedCmdIndex': res.queuedCmdIndex 
                            } 
                        }))
                        return True
                    elif req['call']['path'] == '/DobotServer/SetPTPCmd':
                        try:
                            res = proxy.call('/DobotServer/SetPTPCmd', SetPTPCmd, *(req['call']['params']))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                            return True
                        sock.send(encode_response({
                            'status': 'ok', 
                            'result': { 
                                'result': res.result, 
                                'queuedCmdIndex': res.queuedCmdIndex 
                            } 
                        }))
                        return True
                    elif req['call']['path'] == '/static_map':
                        try:
                            res = proxy.call('/static_map', GetMap, *(req['call']['params']))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'call failed due to "{}"'.format(e) 
                            }))
                            return True
                        sock.send(encode_response({
                            'status': 'ok', 
                            'result': { 
                                'map': occupancy_grid_to_dict(res.map) 
                            } 
                        }))
                        return True
                    else:
                        sock.send(encode_response({
                            'status': 'err', 
                            'msg': 'unknown call path' 
                        }))
                        return True
                elif req['type'] == 'publish':
                    if req['publish']['path'] == '/move_base_simple/goal':
                        try:
                            proxy.publish('/move_base_simple/goal', PoseStamped, pose_stamped_from_dict(req['publish']['data']))
                        except e:
                            sock.send(encode_response({
                                'status': 'err', 
                                'msg': 'publish failed due to "{}"'.format(e) 
                            }))
                            return True
                        sock.send(encode_response({
                            'status': 'ok',  
                        }))
                        return True
                    else:
                        sock.send(encode_response({
                            'status': 'err', 
                            'msg': 'unknown call path' 
                        }))
                        return True
                elif req['type'] == 'transform':
                    sock.send(encode_response({
                        'status': 'err', 
                        'msg':  'unimpl'
                    }))
                    return False
                    # tf2b = tf2_ros.Buffer()
                    # tf2l = tf2_ros.TransformListener(tf2b)
                    # time = req['tf2subscribe'].get('time')
                    # secs = 0
                    # nsecs = 0
                    # if time is not None:
                    #     secs = time['secs']
                    #     nsecs = time['nsecs']
                    # try:
                    #     trans = tf2b.lookup_transform(req['tf2subscribe']['target'], req['tf2subscribe']['source'], rospy.Time(secs, nsecs))
                    # except e:
                    #     sock.send(encode_response({
                    #         'status': 'err', 
                    #         'result':  'transform failed due to {}'.format(e)
                    #     }))
                    #     return True
                    # sock.send(encode_response({
                    #     'status': 'ok', 
                    #     'result':  transform_stamped_to_dict(trans)
                    # }))
                    # return True
                elif req['type'] == 'upgrade':
                    sock.send(encode_response({
                        'status': 'ok', 
                    }))
                    is_upgraded = True
                    print("upgraded")
                    return True
                elif req['type'] == 'hello':
                    sock.send(encode_response({
                        'status': 'ok' 
                    }))
                    print("hello")
                    return True
                else:
                    sock.send(encode_response({
                        'status': 'err', 
                        'msg': 'unknown type' 
                    }))
                    return True
            else:
                if req['type'] == 'subscribe':
                    def on_subscribe(path: str, type: type, datacv: any) -> bool:
                        def on_data(data: type):
                            try:
                                sock.send(encode_response({
                                    'status': 'ok',
                                    'subscription': {
                                        'path': path,
                                        'data': datacv(data)
                                    }
                                }))
                            except:
                                print('subscription send failed')
                                sub.unregister()
                        sock.send(encode_response({
                            'status': 'ok',
                            'seq': req['seq'],
                        }))
                        sub = rospy.Subscriber(path, type, on_data)
                        return True
                    if req['subscribe']['path'] == '/map':
                        return on_subscribe('/map', OccupancyGrid, occupancy_grid_to_dict)
                    elif req['subscribe']['path'] == '/usb_cam/image_correct/compressed':
                        return on_subscribe('/usb_cam/image_correct/compressed', CompressedImage, compressed_image_to_dict)
                    elif req['subscribe']['path'] == '/tf':
                        return on_subscribe('/tf', TFMessage, tfmessage_to_dict)
                    elif req['subscribe']['path'] == '/tf_static':
                        return on_subscribe('/tf_static', TFMessage, tfmessage_to_dict)
                    else:
                        sock.send(encode_response({
                            'status': 'err',
                            'msg': 'unknown path'
                        }))
                        return True
                
            return True
        
        data = {}
        try:
            data = dict(json.loads(packet_content))
        except json.JSONDecodeError as e:
            if e is json.JSONDecodeError:
                print('error: {}'.format(e))
                return False
            
        return process_req(data)

    cache = ''
    while not rospy.is_shutdown():
        while not (cache.isspace() or cache == ''):
            if cache.find('\n\n') != -1:
                [pack, cache] = cache.split('\n\n', 1)
                try:
                    if not on_packet(pack):
                        return
                except:
                    return
        try:
            data = sock.recv(1024)
        except:
            print('connection closed') 
            break
        else:
            cache += data.decode('utf-8')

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