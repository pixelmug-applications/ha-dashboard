# PixelMug HA Entity 轮播与原生状态事件实施指南

> 状态：设计基线（2026-08-26）
> 适用目录：`mps/ha-dashboard/webapp`、`mps/ha-dashboard/bot`、`mps/ha-dashboard/mpy`
> Contract 来源：[`HAEntityContractCatalog.js`](../jeejio-bubble/devices/hass/HAEntityContractCatalog.js)

## 1. 目标与范围

本文覆盖 HA bridge 当前定义的全部 **51 个标准 Entity Contract domain**，用于指导后续把每个 entity 接入已经确定的 PixelMug 模板：

- WebApp 详情页提供 `PixelMug` 标签；
- 用户可选择是否加入状态轮播，并设置 Display name；
- 只有适合产生提醒的 domain 才显示“事件通知”和“提示音”；
- MPY 使用三区模板：左侧图标、右下 Display name、右上状态字幕；
- 状态字幕全部显示一遍之后才切换到下一个 entity；
- 提醒固定 30 秒，可触摸关闭；提醒结束后立即进入该 entity 的当前状态页。

当前已完成的参考实现：

| Domain | 轮播 | 原生状态提醒 | 图标 |
|---|---|---|---|
| `switch` | `ON` / `OFF` | `OFF -> ON`、`ON -> OFF` | ON/OFF 两态 switch 精灵 |
| `lock` | `LOCKED`、`UNLOCKED`、`LOCKING`、`UNLOCKING`、`OPEN`、`OPENING`、`JAMMED` | 任意有效 HA lock state 变化 | locked/unlocked 精灵；异常可回退通用告警图标 |
| `sensor` | `measurement.value + unit`，例如 `23.7°C`、`12A`、`123kWh` | **无** | 按 `device_class` 选择温度、电力、空气、水量等语义图标；未知 class 才使用通用 sensor 精灵 |

## 2. 统一实现规则

### 2.1 轮播状态

1. 右上角第一条必须是 entity 的主状态，使用紧凑大写或短文本。
2. capability 中存在有意义的辅助状态时，可依次轮播；例如 light 的亮度、climate 的当前温度和目标温度。
3. 单位紧贴数值以节省空间，例如 `23.7°C`、`12A`、`80%`、`1.2kW`。
4. 长文本使用现有从屏幕右侧进入的滚动字幕；滚动完成前不切换状态。
5. `unknown` 和 `unavailable` 分别显示 `UNKNOWN`、`UNAVAILABLE`，但不生成提醒。
6. Display name 永远使用用户设置的名称，不把 entity ID 当作常规显示文字。
7. 首次同步、MPY 重启后的全量同步、断线重连后的状态恢复都不生成提醒。

### 2.2 事件提醒

第一版只使用 **HA entity 主 `state` 的原生变化**：

- 普通实体：比较 `oldState.state` 与 `newState.state`；
- 发生型实体（`button`、`event`、`tag`、`scene`、`input_button`）：其 state 通常是时间戳，时间戳变化代表一次新事件；
- 不把 attribute 变化转成事件；亮度、颜色、温度、音量、位置、剩余时间等 attribute 只刷新轮播状态；
- 不提供阈值、范围、变化量、迟滞或冷却时间等用户规则；
- Sensor 是明确例外：即使数值 state 变化也不提醒；
- 同值更新不提醒；`unknown` / `unavailable` 转换第一版也不提醒；
- 通知开关默认关闭；用户开启后才发送提醒；提示音仍从属于通知开关。

提醒文字原则：

- 有稳定枚举状态的 entity：使用 `OLD -> NEW`，例如 `PAUSED -> PLAYING`；
- 发生型 entity：使用语义动作，例如 `PRESSED`、`SCANNED`、`ACTIVATED`；
- 提醒卡片下方仍显示 `From: <Display name>`；提醒结束后进入该 entity 的最新状态页。

### 2.3 图标原则

- 图标素材优先设计为 7～13 px 高，并把右边缘对齐到 `x=14`，与文字区之间保留 1 px；
- 状态差异明显时设计多态精灵，例如灯泡亮/灭、门窗开/关、报警触发/撤防；
- 连续数值或普通 helper 使用单一静态图标；
- `device_class` 只在确实改变语义时分图标，避免为 HA 的每个 class 制作素材；
- 图标颜色属于 MPY presentation，不写入 HA Entity Contract。

## 3. 安防、告警与二元状态

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `binary_sensor` | 按 `device_class` 把 `ON/OFF` 翻译为语义状态；无 class 时显示 `ON/OFF` | 门窗、运动、水滴、烟雾等 class 图标；至少准备通用二态传感器 | 是 | 每次 `on <-> off` |
| `alarm_control_panel` | `DISARMED`、`ARMED HOME`、`ARMED AWAY`、`ARMED NIGHT`、`ARMING`、`DISARMING`、`PENDING`、`TRIGGERED` | shield；撤防、布防、触发三态精灵 | 是 | 任意 alarm 主状态变化 |
| `siren` | `ON` / `OFF` | speaker/siren；静音和鸣响两态 | 是 | `off <-> on` |
| `alert` | 原样规范化为 `IDLE`、`ON`、`OFF` 等 HA 状态 | bell；idle、ringing、acknowledged 三态 | 是 | 任意 alert 主状态变化 |

`binary_sensor` 建议文字映射：

| device class | `on` | `off` | 图标建议 |
|---|---|---|---|
| `door`、`window`、`garage_door`、`opening` | `OPEN` | `CLOSED` | 开/关门窗 |
| `motion`、`occupancy`、`presence` | `DETECTED` / `OCCUPIED` | `CLEAR` / `AWAY` | 人形或运动波纹 |
| `moisture` | `WET` | `DRY` | 水滴 |
| `smoke`、`gas`、`carbon_monoxide` | `DETECTED` | `CLEAR` | 烟雾/气体告警 |
| `problem`、`safety`、`tamper` | `PROBLEM` / `UNSAFE` | `OK` / `SAFE` | 三角告警/盾牌 |
| `connectivity` | `CONNECTED` | `DISCONNECTED` | 链路/断链 |
| `battery` | `LOW` | `NORMAL` | 电池低电量/正常 |
| `plug`、`power` | `POWERED` | `NO POWER` | 插头/闪电 |
| 其它 | `ON` | `OFF` | 通用二态圆点或传感器 |

## 4. 灯光、电源与组合控制

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `light` | `OFF`；开启时依次 `ON`、`BRI 80%`、可选 `COLOR` 或 `2700K` | lightbulb；亮/灭两态，开启时可按颜色染色 | 是 | 只通知主 state `off <-> on`；亮度/颜色 attribute 变化不提醒 |
| `group` | `ON` / `OFF` | 重叠方块或多个节点；亮/灭两态 | 是 | group 主 state `off <-> on`；成员 attribute 不单独提醒 |
| `input_boolean` | `ON` / `OFF` | toggle/check；开/关两态 | 是 | `off <-> on` |
| `fan` | `OFF`；开启时 `ON`、可选 `SPEED 60%`、`OSCILLATE` | fan blades；停止/旋转两态 | 是 | 只通知 `off <-> on`；percentage/oscillating attribute 不提醒 |
| `remote` | `ON` / `OFF`；可选 `ACT <name>` | remote handset/antenna；开/关两态 | 是 | 只通知 `off <-> on`；current activity attribute 不提醒 |

## 5. 温控与环境设备

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `climate` | HVAC state：`OFF`、`HEAT`、`COOL`、`AUTO`、`DRY`、`FAN ONLY` 等；随后 `NOW 23°C`、`TARGET 25°C` 或低/高目标 | thermostat；heat 用火焰、cool 用雪花、off 用空心温控 | 是 | 只通知 HA 主 HVAC state 变化；当前/目标温度 attribute 不提醒 |
| `water_heater` | 主 state；随后 `NOW 48°C`、`TARGET 55°C`、可选 operation mode | boiler/热水罐；off/加热两态 | 是 | 只通知主 state 变化；温度和 operation mode attribute 不提醒 |
| `humidifier` | `ON` / `OFF`；开启时 `NOW 45%`、`TARGET 55%`、可选 mode | droplet/mist；off/on 两态 | 是 | 只通知 `off <-> on`；湿度与 mode attribute 不提醒 |
| `weather` | condition，如 `SUNNY`、`PARTLY CLOUDY`、`RAINY`；随后温度、湿度、风速 | 按 condition 设计太阳、云、雨、雪、雷电精灵 | 是 | 只通知天气 condition 主 state 变化；温湿度、风速 attribute 不提醒 |
| `plant` | 主 state，通常 `OK` / `PROBLEM`；可选滚动 problem 短文本 | sprout；健康/枯萎或告警两态 | 是 | plant 主 state 变化 |

### 5.1 `sensor` 图标分类

`sensor` 仍然只展示状态轮播，不提供事件通知。右上字幕优先直接显示紧凑的 `state + unit_of_measurement`；日期和时间类按本地格式显示。图标根据 `device_class` 归并为以下语义族：

| 图标族 | sensor device class | 状态字幕示例 | 建议图标 |
|---|---|---|---|
| 温度 | `temperature`、`apparent_temperature`、`dew_point` | `23.7°C` | 温度计 |
| 湿度 | `humidity`、`moisture` | `56%` | 水滴；moisture 可在水滴中加入土壤/叶片 |
| 电量与储能 | `battery`、`energy`、`energy_storage`、`energy_distance` | `82%`、`123kWh` | 电池；energy 类可叠加闪电 |
| 电功率 | `power`、`apparent_power`、`reactive_power`、`power_factor` | `860W`、`0.92` | 闪电或功率表 |
| 电流 | `current` | `12A` | 带 `A` 的电表或电流波形 |
| 电压 | `voltage` | `230V` | 带 `V` 的电表 |
| 频率 | `frequency` | `50Hz` | 正弦波 |
| 空气质量与颗粒物 | `aqi`、`pm1`、`pm25`、`pm10` | `AQI 42`、`18µg/m³` | 空气波纹加颗粒点 |
| 气体 | `gas`、`carbon_dioxide`、`carbon_monoxide`、`nitrogen_dioxide`、`nitrogen_monoxide`、`nitrous_oxide`、`ozone`、`sulfur_dioxide`、`volatile_organic_compounds`、`volatile_organic_compounds_parts` | `620ppm` | 气体云或分子点阵；危险气体不由 sensor 自动产生提醒 |
| 气压 | `pressure`、`atmospheric_pressure` | `1012hPa` | 气压表/指针表盘 |
| 光照与辐照 | `illuminance`、`irradiance` | `450lx`、`600W/m²` | 太阳或光芒 |
| 降水 | `precipitation`、`precipitation_intensity` | `2.4mm`、`5mm/h` | 云和雨滴 |
| 风与速度 | `wind_speed`、`wind_direction`、`speed` | `12km/h`、`NW` | 风线；方向类增加箭头 |
| 距离 | `distance` | `2.5km` | 尺子或双向箭头 |
| 时长 | `duration` | `35min` | 沙漏或秒表 |
| 水量、体积与流量 | `water`、`volume`、`volume_storage`、`volume_flow_rate` | `18L`、`2.5L/min` | 水滴、水箱或管道流量 |
| 数据与信号 | `data_rate`、`data_size`、`signal_strength` | `8Mbps`、`-62dBm` | 无线信号/网络波纹 |
| 声压 | `sound_pressure` | `48dB` | 扬声器和声波 |
| 重量 | `weight` | `12.5kg` | 秤 |
| 酸碱度 | `ph` | `pH 7.2` | 试管或水滴加 `pH` |
| 金额 | `monetary` | `$12.30` | 硬币 |
| 日期与时间戳 | `date`、`timestamp` | `AUG 26`、`14:30` | 日历；timestamp 可叠加时钟 |
| 枚举 | `enum` | 原始选项的紧凑大写文本 | 列表/三横线 |
| 其它或无 class | 任意未识别值 | 原始 `state + unit` | 通用 sensor 图标 |

实现时建议由 bot 输出稳定的 `sensor_icon_family`，例如 `temperature`、`electric_power`、`air_quality`。MPY 只按图标族选择 sprite，不直接维护完整的 HA `device_class` 清单。这样新增 HA device class 时可以先安全回退到通用图标，再单独补充映射。

## 6. 开合、移动与清洁设备

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `cover` | `OPEN`、`CLOSED`、`OPENING`、`CLOSING`；可选 `POS 60%`、`TILT 30%` | 根据 device class 使用窗帘、卷帘、车库门；至少开/关两态 | 是 | 任意 cover 主 state 变化；position/tilt attribute 不提醒 |
| `valve` | `OPEN`、`CLOSED`、`OPENING`、`CLOSING`；可选 `POS 60%` | pipe valve；开/关两态 | 是 | 任意 valve 主 state 变化；position attribute 不提醒 |
| `vacuum` | `IDLE`、`CLEANING`、`PAUSED`、`RETURNING`、`DOCKED`、`ERROR` 等；可选 `BAT 80%`、fan speed | robot vacuum；cleaning/docked/error 三态 | 是 | 任意 vacuum 主 state 变化 |
| `lawn_mower` | `IDLE`、`MOWING`、`PAUSED`、`RETURNING`、`DOCKED`、`ERROR` 等 | mower；mowing/docked/error 三态 | 是 | 任意 lawn mower 主 state 变化 |

## 7. 媒体、图像与快照

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 | 实现建议 |
|---|---|---|---|---|---|
| `media_player` | `OFF`、`IDLE`、`PLAYING`、`PAUSED`、`BUFFERING`、`STANDBY` 等；播放时可轮播 title、artist、`VOL 40%` | speaker/playback；播放、暂停、关闭三态 | 是 | 只通知主 playback state 变化；title/volume attribute 不提醒 | 支持 |
| `camera` | 无稳定且有价值的三区文字状态 | camera outline | 否 | 无 | **第一版不提供 PixelMug 标签**；bridge 仅提供快照，32×16 三区模板不适合图片 |
| `image` | 可勉强显示 `UPDATED` 与相对时间，但缺少稳定业务状态 | picture frame | 否 | 无 | **第一版不提供 PixelMug 标签**；保留在 Dashboard 详情页 |

如果未来要支持 camera/image，应使用独立的全屏 32×16 快照 renderer，而不是复用当前三区状态模板。

## 8. 人员、位置与自然状态

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `person` | `HOME`、`AWAY` 或 HA zone 名称 | person silhouette；home/away 可叠加小房子/箭头 | 是 | 语义 location 主 state 变化，例如 `home -> office` |
| `device_tracker` | `HOME`、`AWAY` 或 HA zone 名称 | phone + location pin，或 tracker beacon | 是 | 语义 location 主 state 变化；经纬度 attribute 抖动不提醒 |
| `geo_location` | `2.5km` 等 distance + unit | map pin + event/weather symbol | 否 | 无 | 距离 state 可能频繁变化，第一版只轮播 |
| `zone` | `0 PEOPLE`、`1 PERSON`、`3 PEOPLE` | map pin + people | 是 | zone 计数主 state 变化，例如 `1 -> 2` |
| `sun` | `ABOVE HORIZON` / `BELOW HORIZON`；可选 elevation 和下一次 rise/set | sunrise/sunset 或太阳在地平线上下两态 | 是 | `below_horizon <-> above_horizon` |

若同一个手机 tracker 已汇总到 `person`，产品层面建议用户只选择 `person`，避免同一次到家产生两条提醒；第一版不在协议中自动去重不同 entity。

## 9. 日历、计划、待办与计时器

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `calendar` | `ON` 表示当前处于事件区间，`OFF` 表示没有活动事件；可轮播 message 和开始时间 | calendar；当前事件可加实心圆点 | 是 | `off -> on`（事件开始）、`on -> off`（事件结束） |
| `schedule` | `ON` / `OFF`；可选 `NEXT HH:MM` | calendar-clock；激活/非激活两态 | 是 | `off <-> on` |
| `todo` | `<n> TODO`，例如 `4 TODO` | checklist/clipboard + count | 是 | 未完成数量主 state 变化，例如 `4 -> 3`；第一版不查询具体项目名称作为提醒 |
| `timer` | `ACTIVE`、`PAUSED`、`IDLE`；随后 remaining，如 `04:53` | stopwatch；running/paused/idle 三态 | 是 | `idle -> active`、`active -> paused`、`paused -> active`、`active/paused -> idle`；仅靠主 state 无法区分 finish 与 cancel |

倒计时 remaining 是 attribute 的动态展示，不应每秒产生事件。

## 10. 数值、文本、选择与日期 Helper

| Domain | 右上状态字幕 | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `number` | `value + unit` | horizontal slider | 是 | 数值主 state 变化 |
| `input_number` | `value + unit` | horizontal slider + small input marker | 是 | 数值主 state 变化 |
| `counter` | 整数值 | `1/2` counter blocks | 是 | 计数主 state 变化，包括 increment、decrement、reset |
| `text` | 当前文本，长文本滚动 | textbox/cursor | 是 | 文本主 state 变化；敏感内容不应选择加入 PixelMug |
| `input_text` | 当前文本，长文本滚动 | textbox/cursor + input marker | 是 | 文本主 state 变化；若 HA helper 配置为 password，应禁止轮播和提醒 |
| `select` | 当前 option | bulleted list + selected dot | 是 | option 主 state 变化 |
| `input_select` | 当前 option | bulleted list + input marker | 是 | option 主 state 变化 |
| `date` | 本地化日期，建议紧凑为 `2026-08-26` 或 `AUG 26` | calendar | 是 | 日期主 state 变化 |
| `datetime` | 日期与时间分两条轮播，例如 `AUG 26`、`16:30` | calendar-clock | 是 | datetime 主 state 变化 |
| `time` | 本地化时间，例如 `08:30 AM` 或 `20:30` | clock | 是 | time 主 state 变化 |
| `input_datetime` | 根据 `hasDate` / `hasTime` 使用 date、time 或 datetime 格式 | calendar-clock + input marker | 是 | helper 主 state 变化 |

这些 entity 的通知仍然是用户显式开启的普通 `OLD -> NEW`，不增加阈值或业务规则。

## 11. 动作型和发生型 Entity

这类 entity 的 HA state 往往是最近一次发生时间，而不是持续的开关状态。为了符合现有“先加入轮播，才能开启通知”的模板，轮播页显示最近一次动作的相对时间。

| Domain | 右上状态字幕（按顺序） | 建议图标 | 提供事件通知 | 原生事件 |
|---|---|---|---|---|
| `button` | `LAST 2m`；从未按下时 `NEVER` | finger press/button | 是 | state 时间戳变化时显示 `PRESSED` |
| `input_button` | `LAST 2m`；从未按下时 `NEVER` | finger press + input marker | 是 | state 时间戳变化时显示 `PRESSED` |
| `event` | 最近 `event_type`；随后 `LAST 2m` | eye/pulse/event wave | 是 | state/occurredAt 时间戳变化；提醒文字使用 event type，例如 `PRESSED`、`DOUBLE PRESS` |
| `tag` | `LAST 2m`；可选扫描设备短名 | tag/NFC waves | 是 | scannedAt/state 时间戳变化时显示 `SCANNED` |
| `scene` | `LAST 2m`；从未激活时 `NEVER` | palette/star/sparkle | 是 | scene state 时间戳变化时显示 `ACTIVATED` |
| `script` | `RUNNING` / `IDLE`；可选 `CURRENT n` | script page + play symbol | 是 | `off -> on`（开始）、`on -> off`（结束/取消）；第一版不能从主 state 判断成功或失败 |
| `automation` | `ENABLED` / `DISABLED`；可选 `LAST 2m` | robot/automation nodes；启用/禁用两态 | 是 | 只通知 `off <-> on`；`last_triggered` 是 attribute，第一版不作为事件 |

## 12. 逐 Domain WebApp 配置策略

| 策略 | Domain |
|---|---|
| 已实现：轮播 + 原生事件 + 音效 | `switch`, `lock` |
| 已实现：仅轮播 | `sensor` |
| 计划：轮播 + 原生事件 + 音效 | `alarm_control_panel`, `alert`, `automation`, `binary_sensor`, `button`, `calendar`, `climate`, `counter`, `cover`, `date`, `datetime`, `device_tracker`, `event`, `fan`, `group`, `humidifier`, `input_boolean`, `input_button`, `input_datetime`, `input_number`, `input_select`, `input_text`, `lawn_mower`, `light`, `media_player`, `number`, `person`, `plant`, `remote`, `scene`, `schedule`, `script`, `select`, `siren`, `sun`, `tag`, `text`, `time`, `timer`, `todo`, `vacuum`, `valve`, `water_heater`, `weather`, `zone` |
| 计划：仅轮播，不显示事件/音效选项 | `geo_location` |
| 暂不接入 PixelMug 三区模板 | `camera`, `image` |

此表与 bridge 的 51 个标准 domain 一一对应：2 个已实现事件、1 个已实现只读、45 个计划接入、1 个计划仅轮播、2 个暂不接入，共 51 个。

## 13. 建议的实现结构

不要继续在 bot 和 MPY 中堆叠 `if domain === ...`。建议引入独立的 PixelMug presentation catalog：

```js
const PIXELMUG_PRESENTATIONS = {
  light: {
    notifications: true,
    status(entity) { /* return ["ON", "BRI 80%", "2700K"] */ },
    event(oldEntity, newEntity) { /* compare only primary state */ },
    renderer: "light",
  },
  geo_location: {
    notifications: false,
    status(entity) { /* return ["2.5km"] */ },
    renderer: "geo_location",
  },
};
```

职责边界：

- **HA Entity Contract Catalog**：标准化 HA capability 和 action，不包含 PixelMug 像素布局；
- **PixelMug presentation catalog（bot/WebApp 共识）**：决定 domain 是否支持轮播、是否支持事件、状态字幕和 renderer 名称；
- **Bot**：从 contract snapshot 生成紧凑状态列表，只比较主 state 推导事件；
- **MPY**：根据 renderer 绘制精灵，负责滚动、轮播、提醒和声音；
- **WebApp**：根据 `notifications` 决定是否显示事件和声音选项，并通过现有 BLE 配置协议同步。

建议实现顺序：

1. `binary_sensor`、`alarm_control_panel`、`siren`、`light`、`input_boolean`；
2. `climate`、`cover`、`fan`、`humidifier`、`water_heater`；
3. `person`、`device_tracker`、`weather`、`media_player`；
4. `timer`、`calendar`、`todo`、`automation`、`script`；
5. 其余 helper、发生型 entity 和低频 domain。

每完成一个 domain，至少增加以下测试：

- WebApp 是否显示 PixelMug 标签；
- 无事件 domain 是否彻底隐藏通知/声音选项并强制同步为 false；
- bot 状态字幕及单位格式；
- bot 首次同步不产生事件、同值更新不产生事件；
- 有事件 domain 的原生 state transition 编码；
- MPY renderer 是否选择正确 sprite 区域；
- 过长状态和 Display name 是否完整滚动后才切换 entity。
