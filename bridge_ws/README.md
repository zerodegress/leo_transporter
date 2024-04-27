# bridge_ws

该catkin工作空间提供了一般程序与ROS节点之间的桥接

```sh
rosrun leo_bridge bridge.py
```

## 通信协议

`bridge.py`作为ROS节点的同时提供了TCP下的与一般程序间的通讯，协议有以下特点：

端口5678为服务模式通讯，总是客户端发起请求而服务端响应的一应一答，通讯均使用json传递数据，且在每次通讯正文结尾附加双换行符`\n\n`表示单次通讯结束。另外，如果进行`upgrade`请求，服务模式将升级为订阅-发布模式，此模式下客户端发送订阅和取消订阅请求，服务端发送订阅更新数据，互不干扰，直到进行`downgrade`请求，恢复到服务模式。

`test_bridge_client.py`是单纯的测试脚本，无需理会。

## 5678 API

请求格式：
```json
{
    "type": "call|publish|hello|upgrade|subscribe|unsubscribe|downgrade",
    "call": {
        "path": "调用地址",
        "params": [1， 2， 3] // 参数列表，数组
    },
    "publish": {
        "path": "发布地址",
        "data": {} // 发布数据，对象
    },
    "subscribe": {
        "seq": 0, // 响应序号
        "path": "订阅地址"
    },
    "unsubscribe": {
        "seq": 0, // 响应序号
        "path": "订阅地址"
    }
}
```

响应格式
```json
{
    "status": "ok|err",
    "seq": 0, // 响应序号，可选
    "result": "ok时提供返回值",
    "msg": "err时提供详细错误",
    "subscription": {
        "path": "订阅地址",
        "data": {} // 广播数据
    }
}
```