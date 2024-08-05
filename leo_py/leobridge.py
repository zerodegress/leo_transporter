from typing import Callable,Tuple
import roslibpy
import time

import roslibpy.tf

class LeoBridge:
    def __init__(self, addr: str = '127.0.0.1', port: int = 9090) -> None:
        self.__addr = addr
        self.__port = port
        self.__ros = roslibpy.Ros(host=addr, port=port)
        self.__ros.run()

    def publish(self, topic: str, type: str, msg: dict) -> Tuple[dict, bool]:
        """
        发布话题 Topic

        :param topic: 话题名称
        :param type: Msg 类型
        :param msg: 消息内容

        :return: result: 返回结果
        :return: err_flag: 错误标志
        """
        try:
            talker = roslibpy.Topic(self.__ros, topic, type)
            talker.publish(roslibpy.Message(msg))
            time.sleep(0.1)
            talker.unadvertise()
            return {}, False
        except Exception as e:
            return { "err": e }, True

    def call(self, service: str, type: str, params: dict) -> Tuple[dict, bool]:
        """
        调用服务 Service

        :param service: 服务名称
        :param type: Srv 类型
        :param params: 参数

        :return: result: 返回结果
        :return: err_flag: 错误标志
        """
        try:
            client = roslibpy.Service(self.__ros, service, type)
            result = client.call(roslibpy.ServiceRequest(params))
            return result, False
        except Exception as e:
            return { "err": e }, True

    def subscribe(self, topic: str, type: str, on_msg: Callable[[dict], None]) -> Callable[[], None]:
        """
        订阅话题
        """
        sub = roslibpy.Topic(self.__ros, topic, type)
        sub.subscribe(lambda msg: on_msg(msg))
        return lambda: sub.unsubscribe()
    
    def wait_for_message(self, topic: str, type: str)  -> dict:
        sub = roslibpy.Topic(self.__ros, topic, type)
        res = [None]
        def on_msg(data):
            res[0] = data
        sub.subscribe(lambda msg: on_msg(msg))
        while True:
            if res[0] is not None:
                break
            time.sleep(0.1)
        sub.unsubscribe()
        return res[0]
