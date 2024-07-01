import requests
from typing import Callable,Tuple
import websockets
import asyncio
import json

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

    # async def subscribe(self, topic: str, type: str, on_msg: Callable[[dict], None]) -> Callable[[], bool]:
    #         async def thisLoop():
    #             try:
    #                 async with websockets.connect('ws://{}:{}/ws/ros/topic/{}?type={}'.format(self.__addr, self.__port, topic, type)) as ws:
    #                     while True:
    #                         try:
    #                             msg = await ws.recv()
    #                             on_msg(json.loads(msg.decode(encoding='utf-8')))
    #                         except Exception as e:
    #                             print(e)
    #                             break
    #             except Exception as e:
    #                 print(e)
    #         loop = asyncio.get_event_loop()
    #         task = loop.create_task(thisLoop())
    #         async def end():
    #             task.cancel()
    #             await task
    #             loop.stop()
    #         return end
        
    async def wait_for_message(self, topic: str, type: str) -> dict:
        async with websockets.connect('ws://{}:{}/ws/ros/topic/{}?type={}'.format(self.__addr, self.__port, topic, type)) as ws:
            msg = await ws.recv()
            return json.loads(msg.decode(encoding='utf-8'))
