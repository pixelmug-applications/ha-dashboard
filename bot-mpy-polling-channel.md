# Bot 到 MPY 的 HTTP Polling 通道设计

本文档定义一个标准的 bot -> mpy 轻量事件投递机制。它最初服务于 PixelHass，但不绑定 Home Assistant；天气、股票、日历、消息提醒等 bot 从互联网或局域网获取的信息，都可以通过同一套通道投递给运行在 PixelMug 上的 MicroPython 应用。

## 目标

- bot 可以从 HA、互联网 API、用户配置等来源获取事件。
- mpy 使用 MicroPython 标准 `urequests` 主动轮询事件。
- 协议只描述“发生了什么”，不描述“怎么渲染”。
- 支持未来多个 mpy 订阅同一个 bot。
- mpy 端保持轻量，不承担复杂业务解析、长连接维护或外部服务鉴权。

## 非目标

- 不提供 bot 到 mpy 的 RPC 调用能力。
- 不要求 mpy 直接连接 Home Assistant 或第三方互联网 API。
- 不在协议中固化图标、颜色、标题排版、GIF、动画等 UI 表达。
- 第一版不追求严格实时投递；允许通过短轮询达到秒级提醒。

## 架构

```text
Home Assistant / Weather / Stock / Other APIs
                  |
                  v
                Bot
   discover / fetch / listen / normalize
                  |
                  v
        HTTP polling event inbox
                  |
       GET /mps/events?device_id=...&since=...
                  |
                  v
                MPY
       consume / dispatch / render locally
```

bot 负责复杂性：连接外部服务、发现设备、监听状态变化、过滤、归一化、节流和维护事件队列。

mpy 负责消费事件：定时拉取、记录游标、排队、根据本地 handler 决定显示文字、播放 micropyxel 动效、播放 GIF 或调用本地方法。

## 通信模型

采用 mpy 主动 HTTP polling。

请求：

```text
GET /mps/events?device_id=<device_id>&since=<seq>&token=<token>
```

参数：

- `device_id`：必填。表示订阅事件的 mpy 客户端。第一版可以所有 device 共享同一广播队列，但协议保留该字段，用于未来多设备订阅、过滤和权限控制。
- `since`：可选。mpy 已处理的最后事件序号。缺省或非法时，bot 可以返回当前队列中的最近事件，或返回空事件并给出当前 `seq`。
- `token`：可选但推荐。共享密钥，便于 mpy 用简单 query 参数完成鉴权。

响应：

```json
{
  "ok": true,
  "device_id": "pixelmug_001",
  "seq": 1024,
  "events": [
    {
      "seq": 1024,
      "source": "hass",
      "type": "state_changed",
      "key": "device.on",
      "subject": "light.bed_light",
      "name": "Bed Light",
      "ts": 1784960000,
      "data": {
        "domain": "light",
        "old_state": "off",
        "new_state": "on",
        "area": "bedroom"
      }
    }
  ]
}
```

无新事件时：

```json
{
  "ok": true,
  "device_id": "pixelmug_001",
  "seq": 1024,
  "events": []
}
```

错误响应：

```json
{
  "ok": false,
  "error": "unauthorized",
  "message": "Invalid token"
}
```

## 事件模型

事件协议描述事实和语义，不描述 UI。

字段：

- `seq`：单调递增事件序号。mpy 用它做断点续拉和去重。
- `source`：事件来源，例如 `hass`、`weather`、`stock`、`calendar`。
- `type`：来源内事件类型，例如 `state_changed`、`alert`、`price_changed`。
- `key`：跨来源的轻量语义分类，用于降低 mpy 解析成本。它不是渲染指令。
- `subject`：事件主体，例如 HA entity id、股票 symbol、城市 id。
- `name`：可选的人类可读名称。mpy 可以使用，也可以忽略。
- `ts`：事件发生时间，Unix timestamp，单位秒。
- `data`：来源相关的轻量数据。禁止放入完整 HA state、完整天气响应等大型原始对象。

最小事件：

```json
{
  "seq": 1,
  "source": "hass",
  "type": "state_changed",
  "key": "device.on",
  "subject": "light.bed_light"
}
```

## key 命名建议

`key` 表示“语义”，不是 UI 动作。建议采用 `<category>.<event>` 形式。

通用设备类：

- `device.on`
- `device.off`
- `device.open`
- `device.closed`
- `device.motion`
- `device.no_motion`
- `device.locked`
- `device.unlocked`
- `device.available`
- `device.unavailable`

指标类：

- `metric.changed`
- `metric.threshold`
- `metric.high`
- `metric.low`

消息类：

- `message.received`
- `message.mentioned`

天气类：

- `weather.changed`
- `weather.alert`
- `weather.rain`
- `weather.snow`

股票类：

- `stock.price_changed`
- `stock.up`
- `stock.down`
- `stock.threshold`

未能归类时：

- `event.generic`

mpy 可以维护本地 handler 表：

```python
handlers = {
    "device.on": show_device_on,
    "device.off": show_device_off,
    "device.open": show_device_open,
    "weather.alert": show_weather_alert,
    "stock.price_changed": show_stock,
}
```

没有对应 handler 时，mpy 使用本地默认展示逻辑。

## Home Assistant 事件归一化建议

PixelHass bot 监听 HA `state_changed` 后，不应直接投递完整 HA event。建议投递精简事实事件。

示例：

```json
{
  "seq": 2048,
  "source": "hass",
  "type": "state_changed",
  "key": "device.open",
  "subject": "binary_sensor.front_door",
  "name": "Front Door",
  "ts": 1784960000,
  "data": {
    "domain": "binary_sensor",
    "device_class": "door",
    "old_state": "off",
    "new_state": "on",
    "area": "entry"
  }
}
```

归一化可以在 bot 侧逐步增强：

- `light/switch/fan`: `on` -> `device.on`，`off` -> `device.off`
- `cover`: `open/opening` -> `device.open`，`closed/closing` -> `device.closed`
- `lock`: `locked` -> `device.locked`，`unlocked` -> `device.unlocked`
- `binary_sensor` with motion/occupancy: `on` -> `device.motion`，`off` -> `device.no_motion`
- `binary_sensor` with door/window/opening: `on` -> `device.open`，`off` -> `device.closed`
- `sensor/number`: 值变化 -> `metric.changed`，超过用户阈值 -> `metric.threshold`

mpy 不需要穷举 HA domain。它只处理通用 `key` 和必要的 `data`。

## Bot 端职责

bot 端应提供一个可复用的 event inbox 模块，供 PixelHass 和其它 bot 使用。

职责：

- 维护全局递增 `seq`。
- 按 `device_id` 维护订阅配置。第一版可以所有 device 返回广播队列。
- 保存有限长度 ring buffer，例如最近 50-200 条事件。
- 对外提供 HTTP polling endpoint。
- 处理鉴权、参数校验、事件过期、队列截断。
- 对来源事件做过滤、归一化、节流和去重。

建议策略：

- 同一 `subject` 在短时间内重复变为相同状态时丢弃。
- 事件队列只保存轻量事件，不保存图片、音频或大对象。
- bot 重启后 `seq` 可以从 0 重新开始。mpy 发现响应 `seq` 小于本地 `last_seq` 时重置游标。
- 如果 `since` 太旧，bot 返回当前 ring buffer 中还保留的事件；mpy 接受可能丢失旧事件。

## MPY 端职责

mpy 端只实现轻量 polling client 和本地事件分发。

建议流程：

```text
load config: url, device_id, token, poll_interval
last_seq = 0

loop:
  GET /mps/events?device_id=...&since=last_seq&token=...
  if ok:
    for event in events sorted by seq:
      if event.seq > last_seq:
        enqueue(event)
        last_seq = event.seq
  play local animations from queue
  sleep poll_interval
```

mpy 不应依赖协议中的 UI 字段。不同应用可以选择：

- 显示短文字。
- 根据 `key` 播放 micropyxel 动效。
- 根据 `source/type/subject` 播放本地 GIF。
- 调用本地 handler 方法。
- 忽略不感兴趣的事件。

## 轮询频率

建议第一版使用短轮询：

- 默认 `poll_interval`: 1-3 秒。
- 网络失败时退避到 5-15 秒。
- 请求超时应尽量短，避免阻塞渲染循环。

暂不采用长轮询。MicroPython `urequests` 在嵌入式环境中维护长连接和异常恢复成本较高，短轮询更稳。

## 安全

第一版使用共享 token 即可：

```text
GET /mps/events?device_id=pixelmug_001&since=10&token=secret
```

后续可以扩展为：

- 每个 `device_id` 独立 token。
- 按 device 限制订阅来源或 subject。
- 仅绑定局域网地址或用户配置的 host。

注意：HA token、股票 API key 等外部服务密钥只应存在 bot 侧，不应下发到 mpy。

## 与渲染解耦

协议禁止要求 mpy 按某种 UI 渲染事件。因此不定义这些字段为标准字段：

- `icon`
- `color`
- `title`
- `animation`
- `gif`
- `method`

如果某个应用确实需要传递 UI hint，可以放在 `data` 中作为应用私有字段，但 mpy 必须能够忽略它们。标准消费者只依赖 `source/type/key/subject/data`。

## PixelHass 第一版落地建议

PixelHass 可以作为该机制的第一个 producer。

bot：

- 使用 `devices/hass/HassBridge` 发现 HA entities。
- 监听 `ha.state_changed`。
- 过滤不关心或不可用状态。
- 将 HA event 归一化成标准事件。
- 写入 event inbox。
- 提供 `/mps/events` polling endpoint。

mpy：

- 使用 `urequests` 拉取 `/mps/events`。
- 保存 `last_seq`。
- 按 `key` 分发到本地 micropyxel 动效。
- 默认 handler 可显示极短文字或通用闪烁提醒。

后续天气、股票等功能只需要新增 bot producer，不需要改 polling 通道。
