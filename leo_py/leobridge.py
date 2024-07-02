import requests
from typing import Callable,Tuple
import websockets
import asyncio
import json
import re
from typing import Union

class LeoBridge:
    def __init__(self, addr: str = '127.0.0.1', port: int = 5679) -> None:
        self.__addr = addr
        self.__port = port

    def publish(self, topic: str, type: str, msg: dict) -> Tuple[dict, bool]:
        """
        发布话题 Topic

        :param topic: 话题名称
        :param type: Msg 类型
        :param msg: 消息内容

        :return: result: 返回结果
        :return: err_flag: 错误标志
        """

        res = requests.post('http://{}:{}/api/ros/publish'.format(self.__addr, self.__port), json={
            'path': topic,
            'type': type,
            'msg': msg,
        })

        result = res.json().get("result",{}) # 如果 result 是 None, 返回空字典
        err_flag = False if res.json().get("status") == "ok" else True # 如果 status 是 ok, 返回 False

        return result,err_flag

    def call(self, service: str, type: str, params: dict) -> Tuple[dict, bool]:
        """
        调用服务 Service

        :param service: 服务名称
        :param type: Srv 类型
        :param params: 参数

        :return: result: 返回结果
        :return: err_flag: 错误标志
        """

        res = requests.post('http://{}:{}/api/ros/call'.format(self.__addr, self.__port), json={
            'path': service,
            'type': type,
            'params': params
        })

        result = res.json().get("result",{}) # 如果 result 是 None, 返回空字典
        err_flag = False if res.json().get("status") == "ok" else True # 如果 status 是 ok, 返回 False
        
        return result,err_flag

    async def subscribe(self, topic: str, type: str, on_msg: Callable[[dict], None]) -> asyncio.Task:
        async def thisLoop():
            try:
                async with websockets.connect('ws://{}:{}/ws/ros/topic/{}?type={}'.format(self.__addr, self.__port, re.sub(r'^/', '', topic), type)) as ws:
                    while True:
                        try:
                            msg = await ws.recv()
                            on_msg(json.loads(msg.decode(encoding='utf-8')))
                        except Exception as e:
                            print(e)
                            break
            except Exception as e:
                print(e)
        task = asyncio.get_event_loop().create_task(thisLoop())
        return task
        
    async def wait_for_message(self, topic: str, type: str) -> dict:
        async with websockets.connect('ws://{}:{}/ws/ros/topic/{}?type={}'.format(self.__addr, self.__port, re.sub(r'^/', '', topic), type)) as ws:
            msg = await ws.recv()
            return json.loads(msg.decode(encoding='utf-8'))
        
    def wait_for_message_sync(self, topic: str, type: str) -> dict:
        return asyncio.get_running_loop().run_until_complete(self.wait_for_message(topic, type))
        
    async def subscribe_frames(self, on_frames: Callable[[dict], None]) -> asyncio.Task:
        async def thisLoop():
            try:
                async with websockets.connect('ws://{}:{}/ws/frames'.format(self.__addr, self.__port)) as ws:
                    while True:
                        try:
                            msg = await ws.recv()
                            on_frames(json.loads(msg.decode(encoding='utf-8')))
                        except Exception as e:
                            print(e)
                            break
            except Exception as e:
                print(e)
        task = asyncio.get_event_loop().create_task(thisLoop())
        return task
    
    async def wait_for_frames_message(self) -> dict:
        async with websockets.connect('ws://{}:{}/ws/frames'.format(self.__addr, self.__port)) as ws:
            msg = await ws.recv()
            return json.loads(msg.decode(encoding='utf-8'))
        
    def wait_for_frames_message_sync(self) -> dict:
        return asyncio.get_running_loop().run_until_complete(self.wait_for_frames_message())

    async def lookup_transform_from_map(self, target: str) -> Union[dict, None]:
        find_list = list(filter(lambda x: x[0] == target, await self.wait_for_frames_message()))
        if len(find_list) > 0:
            return find_list[0][1]
        return None
    
    def lookup_transform_from_map_sync(self, target: str) -> Union[dict, None]:
        return asyncio.get_running_loop().run_until_complete(self.lookup_transform_from_map(target))
