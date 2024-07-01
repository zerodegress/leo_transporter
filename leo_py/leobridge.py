import requests
from typing import Callable
import websockets
import asyncio
import json

class LeoBridge:
    def __init__(self, addr: str = '127.0.0.1', port: int = 5679) -> None:
        self.__addr = addr
        self.__port = port

    def publish(self, topic: str, type: str, msg: dict) -> dict:
        res = requests.post('http://{}:{}/api/ros/publish'.format(self.__addr, self.__port), json={
            'path': topic,
            'type': type,
            'msg': msg,
        })
        return res.json()

    def call(self, service: str, type: str, params: dict) -> dict:
        res = requests.post('http://{}:{}/api/ros/call'.format(self.__addr, self.__port), json={
            'path': service,
            'type': type,
            'params': params
        })
        return res.json()

    async def subscribe(self, topic: str, on_msg: Callable[[dict], None]) -> Callable[[], bool]:
        async with websockets.connect('ws://{}:{}/ws/ros/topic/{}'.format(self.__addr, self.__port, topic)) as ws:
            async def loop():
                while True:
                    msg = await ws.recv()
                    on_msg(json.loads(msg.decode(encoding='utf-8')))
            task = asyncio.tasks.create_task(loop())
            return lambda: task.cancel()