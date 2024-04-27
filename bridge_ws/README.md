# bridge_ws

该catkin工作空间提供了一般程序与ROS节点之间的桥接

```sh
rosrun leo_bridge bridge.py
```

## 通信协议

`bridge.py`作为ROS节点的同时提供了TCP下的与一般程序间的通讯，协议有以下几点：

1. 端口5678为服务模式通讯，总是客户端发起请求而服务端响应，通讯均使用json传递数据，且在每次通讯正文结尾附加双换行符`\n\n`表示单次通讯结束
2. 端口5679为广播模式通讯，客户端只需要监听服务端发送的消息，通讯格式与5678相同。

`test_bridge_client.py`是单纯的测试脚本，无需理会。

## 5678 API


请求格式：
```json
{
    "type": "call|publish|hello",
    "call": {
        "path": "调用地址",
        "params": [1， 2， 3] // 参数列表，数组
    },
    "publish": {
        "path": "发布地址",
        "data": {} // 发布数据，对象
    }
}
```

响应格式
```json
{
    "status": "ok|err",
    "result": "ok时表示结果",
    "msg": "err时提供详细错误"
}
```