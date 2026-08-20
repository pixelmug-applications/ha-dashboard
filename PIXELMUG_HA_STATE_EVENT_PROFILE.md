# PixelMug Home Assistant State / Event 显示规范

本文从 [`HAEntityContractCatalog.js`](../jeejio-bubble/devices/hass/HAEntityContractCatalog.js) 当前定义的 51 个标准 Entity Contract 中，提炼适合 PixelMug 32×16 像素屏幕的数据。它定义“显示什么”和“何时打断”，不规定具体像素素材，也不改变 bridge 现有 contract。

## 1. 两类信息

### State：持久状态，参与轮播

State 是实体此刻仍然成立的事实，例如灯已开、亮度 60%、室温 23°C、门已锁、人在公司。它可以在任意时刻重新读取并渲染，适合加入常规轮播。

一个 State 页面只保留以下信息：

- 实体图标或 domain/device class 图标；
- 一个主值，例如 `ON`、`23°`、`60%`、`HOME`；
- 一个可选辅值，例如目标温度、剩余时间、电量；
- 状态色，例如关闭灰色、正常蓝/绿、告警黄/红；
- 实体短名只在确有辨识需要时滚动显示，不与主值同时塞入一屏。

不应把所有 capability 都画出来。优先级固定为：安全状态 > 主工作状态 > 核心测量值 > 辅助参数。

### Event：瞬时事实，抢占轮播

Event 表示“刚刚发生了什么”，例如门刚打开、报警触发、某人到家、计时结束。它进入一个独立的抢占队列，显示完毕后恢复被打断的 State 页面。

Event 有三种来源：

1. **状态迁移**：比较同一实体的旧/新快照，例如 `light: off → on`。
2. **属性迁移**：主 state 没变，但 capability 发生变化，例如灯仍为 `on`，亮度从 20% 变到 80%。
3. **发生型实体**：`event`、`button`、`input_button`、`tag`、`scene` 等通过时间戳或 occurrence 字段表示一次新发生。

因此，“light 有 event”在 PixelMug 语义中成立，但它不是 bridge 里额外的 light event capability，而是由两份 light entity 快照推导出来的事件。

## 2. 建议的数据模型

### StateFrame

```json
{
  "entityId": "light.desk",
  "domain": "light",
  "icon": "lightbulb",
  "primary": "60%",
  "secondary": "ON",
  "accent": "#ffd54f",
  "visible": true,
  "rotationWeight": 1,
  "updatedAt": 0
}
```

### EventNotice

```json
{
  "id": "light.desk:power:on:revision",
  "entityId": "light.desk",
  "type": "state_changed",
  "transition": "off->on",
  "icon": "lightbulb-on",
  "primary": "ON",
  "accent": "#ffd54f",
  "priority": 3,
  "autoDismissMs": 5000,
  "dismissible": true,
  "dedupeKey": "light.desk:power:on"
}
```

渲染端只依赖规范化后的 `primary`、`secondary`、图标和颜色，不再理解 HA 的全部 attributes。

## 3. 抢占与队列策略

| 等级 | 用途 | 默认行为 | 例子 |
|---|---|---|---|
| P0 紧急 | 人身、安防或设备危险 | 立即抢占；不自动关闭；必须手动关闭或收到恢复事件 | 报警触发、烟雾/燃气/漏水、门锁卡住、警笛开启 |
| P1 重要 | 用户很可能需要马上知道 | 立即抢占 8 秒；可手动关闭 | 门窗打开、门锁解锁、人员到家/离家、设备故障 |
| P2 提醒 | 有明确完成点或一次性动作 | 抢占 5 秒；可手动关闭 | 计时结束、按钮按下、日历事件开始、扫地完成 |
| P3 信息 | 普通操作反馈 | 默认不抢占；用户开启该实体提醒后显示 3 秒 | 灯开关、亮度改变、风扇档位、Helper 参数变化 |

队列规则：

- 高优先级可以覆盖低优先级；同级按发生时间排队。
- P0 到来时清除尚未显示的 P3；P1/P2 不丢弃，但同一实体的连续变化可以合并。
- 同一 `dedupeKey` 在 2 秒内只保留最后一次；滑杆、亮度、音量等连续变化在 500–1000 ms 静默期后生成一次最终事件。
- 恢复事件可关闭对应的粘性 P0，例如 `smoke on → off` 关闭烟雾告警，再显示 5 秒“已恢复”。
- 用户手动关闭只关闭当前 notice，不改变 HA entity，也不执行 service。
- 首次全量同步不产生 Event；断线重连后的批量快照也不产生普通 Event。
- 重连时如果实体当前仍处于 P0 危险状态，应重新显示 P0；其他旧事件不补播。
- service 调用成功本身不生成 Event，以随后收到的 entity 更新为准，避免“命令成功”和“状态变化”重复提醒。

## 4. 通用变化规则

所有 domain 都继承以下规则：

- `available → unavailable`：仅对用户置顶实体、安防实体和关键传感器产生 P1“离线”；其他实体只从轮播中临时隐藏。
- `unavailable → available`：P2 显示 3 秒“已恢复”，并恢复轮播。
- 只有 StateFrame 最终显示值发生变化时才刷新屏幕，忽略无关 attribute 更新时间。
- 数值传感器不应每次数值抖动都抢占。Event 必须来自阈值越界、等级变化或用户显式订阅。
- 名称、单位、区域和图标变化属于配置更新，不属于用户事件。

## 5. Domain 映射

“默认轮播”为“否”的实体仍可由用户手动置顶；“默认 Event 为无”表示仅应用上述 unavailable 通用规则。

### 5.1 灯光、电源与组合

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `light` | `power`；开灯时主值优先显示 `brightness%`，辅值 `ON`；用 `color` 或 `colorTemperature` 决定强调色 | 是 | `off↔on` 为 P3；亮度/颜色/色温改变合并为 P3；默认不抢占，可按实体开启 |
| `switch` | `ON/OFF` | 是 | `off↔on` 为 P3，默认不抢占 |
| `input_boolean` | `ON/OFF` | 否 | `off↔on` 为 P3，适合用户把重要 Helper 显式配置为提醒源 |
| `group` | 聚合 `ON/OFF`，可选辅值为开启成员数（若上层能取得） | 是 | 聚合状态变化 P3；成员自己的重要事件应由成员实体产生，不重复用 group 通知 |
| `remote` | `ON/OFF`，可选 `currentActivity` | 否 | 电源或 activity 改变 P3，默认不抢占 |

### 5.2 安防、门窗与告警

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `binary_sensor` | 根据 `deviceClass` 显示 Open/Closed、Detected/Clear、Wet/Dry、Occupied/Away 等 | 是 | 见下方 device class 规则；这是 PixelMug 最重要的事件来源之一 |
| `alarm_control_panel` | `Disarmed`、`Armed home/away/night`、`Pending`、`Triggered` | 是 | `triggered` P0 粘性；`pending/arming` P1；布防/撤防 P1 显示 5 秒；恢复后 P1 |
| `lock` | `Locked/Unlocked/Locking/Unlocking/Jammed` | 是 | `jammed` P0 粘性；`unlocked` P1 8 秒；`locked` P2 5 秒；中间态只更新 State |
| `siren` | `ON/OFF` | 是 | `on` P0 粘性；`off` 关闭对应告警并显示 P1 5 秒 |
| `alert` | `ON/OFF/IDLE` | 是 | `on` 默认 P1 并保持到 acknowledge/恢复；具体 alert 可配置为 P0；`off/idle` 为恢复 P2 |

`binary_sensor` 事件等级：

| device class | 激活事件 | 恢复事件 |
|---|---|---|
| `smoke`, `gas`, `moisture`, `safety` | P0 粘性 | P1，5 秒，并关闭对应 P0 |
| `problem`, `tamper` | P1；明确涉及安防时可提升 P0 | P2，5 秒 |
| `door`, `window`, `garage_door`, `opening` | Open 为 P1，8 秒 | Closed 为 P2，5 秒 |
| `motion`, `occupancy`, `presence` | Detected/Occupied 为 P1，5 秒 | Clear/Away 默认不抢占，可配置 P2 |
| `lock` | Unlocked 为 P1 | Locked 为 P2 |
| `connectivity`, `plug`, `power`, `running`, `moving`, `sound`, `vibration` | P2 或 P3，由用户订阅 | 默认不抢占 |
| 其他/无 device class | `off→on` P2，`on→off` P3 | 用户可覆盖 |

### 5.3 环境、能耗与数值

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `sensor` | `measurement.value + unit`；图标和颜色由 `deviceClass` 决定 | 是 | 默认无；只在阈值跨越时产生 `threshold_crossed`。电池低 P1、恢复 P2；温度/湿度/CO₂/功率/能耗等阈值由用户配置 |
| `weather` | 天气 condition 图标；主值温度，辅值湿度或 condition | 是 | condition 进入 lightning/hail/exceptional 等危险集合时 P1；普通天气变化不抢占；温度阈值可配置 |
| `plant` | `OK/Problem`；辅值可显示问题传感器数量 | 是 | `problem` P1，建议保持 10 秒；恢复 P2 |
| `geo_location` | 距目标区域的 `distance + unit`，名称表示事件来源 | 否 | 新实体出现、进入关注半径或距离阈值 P1；离开/移除 P2。需要 gateway 同时处理 entity 新增/删除 |
| `zone` | 区域内人数 | 否 | 人数增加/减少 P2；若已由 person 事件提示则去重 |
| `sun` | `Above/Below horizon`；辅值为下一次日出/日落 | 否 | 日出、日落 P2，5 秒；默认关闭抢占 |
| `number`, `input_number`, `counter` | 数值和单位；counter 无单位时显示整数 | 否 | 数值变化 P3，默认不抢占；阈值规则可提升为 P1/P2 |

对于 `sensor`：

- `measurement`、`measurement_angle` 显示当前值，不在设备端计算历史均值。
- `total`、`total_increasing` 轮播显示当前累计值；不要把每次累计增加都当作 Event。
- `date`、`timestamp`、`uptime` device class 使用格式化时间；它们仍是只读 sensor，不是可编辑的 date/time domain。

### 5.4 温控与连续控制设备

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `climate` | HVAC mode；主值 `current temperature`，辅值 `target` | 是 | off/heat/cool 等模式变化 P2；目标温度变化 P3；过温/低温必须由 sensor 阈值事件承担 |
| `water_heater` | operation mode；当前/目标温度 | 是 | 开关或 mode 变化 P2；目标温度变化 P3；异常温度由 sensor 告警 |
| `humidifier` | `ON/OFF`；当前湿度，辅值目标湿度或 mode | 是 | 开关/mode P2；目标湿度 P3；湿度阈值由 sensor 告警 |
| `fan` | `ON/OFF`；开时显示 `percentage%`，可选 oscillating 标记 | 是 | 开关 P3；档位/摆风 P3，默认不抢占 |

### 5.5 开合、清洁与运动设备

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `cover` | Open/Closed/Opening/Closing；有 position 时显示百分比 | 是 | 门、车库门 device class 打开为 P1；普通窗帘打开/关闭为 P2；停止/位置变化不单独提醒 |
| `valve` | Open/Closed/Opening/Closing；有 position 时显示百分比 | 是 | 非预期打开 P1；普通开关 P2；连续 position 变化只更新 State |
| `vacuum` | Cleaning/Paused/Returning/Docked/Error；辅值电量 | 是 | error P1；完成并 docked P2；开始/暂停/回充 P3；locate 不生成提醒 |
| `lawn_mower` | Mowing/Paused/Returning/Docked/Error | 是 | error P1；完成/docked P2；开始/暂停 P3 |

### 5.6 媒体、图像与快照

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `media_player` | Playing/Paused/Idle/Off；播放时辅值为 title，必要时再滚动 artist | 是 | 播放状态变化 P3；track/title 变化只更新 State；默认不抢占；音量连续变化不产生 Event |
| `camera` | 仅快照缩略图；32×16 下按中心裁切或 letterbox，不支持流 | 否 | contract 本身无摄像头事件；只能由外部 binary_sensor/event 触发后临时请求并显示快照 |
| `image` | 静态图或最新 image 内容的 32×16 缩略图 | 否 | image 更新时间改变默认不抢占；用户绑定到其他事件时才显示 |

摄像头通知建议是组合规则，而不是 camera 自身规则：例如 `binary_sensor.front_door_motion on` 产生 P1，同时把 `camera.front_door` 的快照作为该 notice 的视觉内容。

### 5.7 人员与位置

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `person` | Home/Away/Zone 名称 | 是 | Home、Away 或 Zone 改变时生成 enter/leave/move P1，8 秒 |
| `device_tracker` | Home/Away/Zone 名称；仅显示用户选择的 tracker | 否 | 位置改变 P1；同一 person 已由该 tracker 汇总时，优先 person 并抑制重复 tracker notice；GPS 坐标微动不通知 |

位置事件必须基于语义位置 `location.value`，不能直接比较经纬度。`Home → Office` 可以规范化为“离家”和“到公司”两个语义，但 32×16 屏默认合并成一个 `HOME → OFFICE` notice。

### 5.8 日历、计划、待办和时间

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `calendar` | 当前/下一事件的短标题；辅值开始时间；没有事件时不显示 | 是 | `active: false→true` 为事件开始 P1/P2，8 秒；结束 P3；全天事件默认不抢占 |
| `schedule` | `ON/OFF`；可选 nextEvent | 否 | 活跃区间开始/结束 P3，默认不抢占 |
| `todo` | 未完成项目数 | 是 | 数量增加 P2；数量减少默认不抢占。仅凭 contract state 无法知道具体项目标题，除非显式调用 `getItems` |
| `timer` | Active 时显示动态 remaining；Paused 显示 remaining + pause；Idle 可隐藏 | 是 | active→idle 且达到 finishesAt 为“计时结束”P1/P2，5 秒；pause/cancel P2；每秒倒计时只刷新 State，不产生 Event |
| `date`, `datetime`, `time` | 格式化值 | 否 | 设置值变化 P3，默认不抢占 |
| `input_datetime` | 根据 `hasDate/hasTime` 作为 date、time 或 datetime 渲染 | 否 | 值变化 P3，默认不抢占 |

### 5.9 文本、选择和动作实体

| Domain | StateFrame | 默认轮播 | EventNotice |
|---|---|---:|---|
| `select`, `input_select` | 当前 selection；超长值滚动或缩写 | 否 | option 改变 P3，默认不抢占 |
| `text`, `input_text` | 当前短文本；password mode 不得显示 | 否 | 文本改变默认不产生 Event，避免隐私泄露和频繁提醒 |
| `button`, `input_button` | 没有有意义的持久状态；不进入轮播 | 否 | `lastTriggered` 时间戳变新时产生 Pressed P2，5 秒 |
| `event` | 默认不进入轮播；可选显示最近 event type 与相对时间 | 否 | `occurredAt` 变新时产生 P2；若 event type 匹配 smoke/alarm/leak 等安全规则则提升为 P0/P1 |
| `tag` | 没有有意义的持久状态 | 否 | `scannedAt` 变新时产生 Scanned P2，5 秒；可显示 tag 名和扫描设备短名 |
| `scene` | 没有持续的运行状态；可选显示最近激活时间 | 否 | `lastTriggered` 变新时产生 Activated P2，3–5 秒 |
| `script` | Running/Idle；只对长任务建议轮播 | 否 | idle→running P2；running→idle P2；错误需由 script 关联的 alert/event 提供，当前 contract 不含错误字段 |
| `automation` | Enabled/Disabled；可选 current | 否 | `lastTriggered` 变新时 P2；启用/禁用 P3；不要把 automation trigger 和它造成的设备变化强行合并，除非 context 能可靠关联 |

## 6. 默认轮播集合

设备首次接入时，建议只自动加入以下高价值 State，避免几十个 helper 把屏幕占满：

1. 用户显式置顶的实体；
2. `weather`；
3. 常用环境 `sensor`，例如温度、湿度、空气质量、电量；
4. `person`；
5. 安防 `alarm_control_panel`、`lock`、关键 `binary_sensor`；
6. 当前正在工作的 `climate`、`media_player`、`vacuum`、`lawn_mower`、`timer`；
7. 当前为 on/open/active 的灯、开关、cover、valve、风扇、加湿器和热水器；
8. 有当前或临近事件的 `calendar`，以及未完成数大于 0 的 `todo`。

关闭、空闲、无内容的普通设备可以降权或暂时不轮播，但仍保留在 dashboard 中。轮播是 PixelMug 本地的展示选择，不应反向修改 HA entity 或 dashboard 可见性。

## 7. 推荐的派生流程

```text
HA entity update
  -> bridge 标准 Entity Contract / capability snapshot
  -> 与该 entity 的上一份 snapshot 比较
  -> buildStateFrame(newSnapshot)
  -> deriveEventNotices(oldSnapshot, newSnapshot)
  -> threshold / device-class / user-rule enrichment
  -> dedupe + priority queue
  -> PixelMug renderer
       normal: State carousel
       interrupt: Event notice
       dismiss/timeout: resume prior carousel position
```

实现时建议另建 `PixelMugPresentationCatalog`，键为 contract 的 `presentation.component`，必要时再根据 `deviceClass` 分派。不要把 32×16 的布局、颜色、停留时间直接加入 `HAEntityContractCatalog`：前者是设备展示策略，后者是 HA 能力和 action 的标准化边界。

## 8. 第一阶段实现范围

建议先完成以下 domain，已经覆盖绝大多数真实使用场景：

- State：`sensor`、`binary_sensor`、`weather`、`person`、`light`、`switch`、`climate`、`lock`、`alarm_control_panel`、`media_player`、`timer`；
- Event：`binary_sensor`、`alarm_control_panel`、`lock`、`siren`、`person`、`event`、`button`、`input_button`、`tag`、`timer`、`calendar`；
- 组合提醒：门铃/运动 `binary_sensor` + `camera` 快照。

其他 contract 先保留本文映射，但可以不在第一版 PixelMug renderer 中实现。
