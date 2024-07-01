# @leojs/server

## 构建与部署

可直接使用项目根目录下的`deploy_js.sh`来同时部署服务和前端。

## API

该服务会在`0.0.0.0:5679`地址上提供http和websocket服务，具体如下：

### POST方法

#### /api/ros/publish

请求格式:
```json
{
    "path": "", // ros topic路径
    "type": "", // ros 消息类型
    "msg": {}   // ros 消息对应的json
}
```

响应格式:
```json
{
    "status": "ok", // ok表示成功
    "result": {} // 返回结果
}
```


#### /api/ros/call

请求格式:
```json
{
    "path": "", // ros topic路径
    "type": "", // ros 消息类型
    "params": {}   // ros 调用参数对应的json
}
```

响应格式:
```json
{
    "status": "ok", // ok表示成功
    "result": {} // 返回结果
}
```

### WebSocket

#### /ws/ros/topic/{topicName}?type={topicType}

接受数据类型为topicType

#### /ws/frames

接收数据类型为`[string, Transform][]`