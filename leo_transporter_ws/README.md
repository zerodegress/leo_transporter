# bridge_ws

该catkin工作空间提供了一般程序与ROS节点之间的桥接

```sh
rosrun leo_bridge bridge.py
```

## 通信协议

`bridge.py`作为ROS节点的同时提供了TCP下的与一般程序间的通讯，协议有以下特点：

端口5678为服务模式通讯，总是客户端发起请求而服务端响应的一应一答，通讯均使用json传递数据，且在每次通讯正文结尾附加双换行符`\n\n`表示单次通讯结束。另外，如果进行`upgrade`请求，服务模式将升级为订阅模式，此模式下客户端发送订阅和取消订阅请求，服务端发送订阅更新数据，互不干扰，直到进行`downgrade`(未实现)请求，恢复到服务模式。

### 服务模式

服务模式严格一应一答，请求体中不包含seq字段

### 订阅模式

订阅模式下为全双工工作模式，此模式下服务端可主动向客户端发送订阅的消息，同时客户端仍然可以正常进行请求但并不确保立即应答，此时客户端请求体中需要包含字段`seq`序号，响应时将以`seq`字段来区分一般订阅消息和不同的相应。服务端不确保相同seq之间请求的区分。

## 5678 API

请求格式：
```json
{
    "type": "call|publish|hello|upgrade|subscribe|transform|unsubscribe|downgrade",
    "seq": 0, // 请求序号，仅订阅模式
    "call": {
        "path": "调用地址",
        "params": [1， 2， 3] // 参数列表，数组
    },
    "publish": {
        "path": "发布地址",
        "data": {} // 发布数据，对象
    },
    "subscribe": {
        "path": "订阅地址"
    },
    "transform": {
        "target": "目标地址",
        "source": "源地址",
        "time": { // 可选，转换时间
            "secs": 0, // 秒数
            "nsecs": 0, // 纳秒数
        }
    },
    "unsubscribe": {
        "path": "订阅地址"
    }
}
```

响应格式
```json
{
    "status": "ok|err",
    "seq": 0, // 响应序号，仅订阅模式
    "result": "ok时如有返回提供返回值",
    "msg": "err时提供详细错误",
    "subscription": {
        "path": "订阅地址",
        "data": {} // 广播数据
    }
}
```