# PixelMug × Home Assistant 超级 Mini 看板设计文档

## 1. 文档目的

本文档定义一套基于 Home Assistant 全量设备与状态数据的 PixelMug 超级 Mini 看板方案，覆盖：

- Bubble Bot 如何通过 HassExternBridge 获取全量 Home Assistant 信息；
- Bubble Bot 如何完成实体归一化、语义分类、设备去重、区域聚合、卡片生成与事件调度；
- 移动 WebApp 如何展示自动分类结果，并允许用户进行简单编辑；
- PixelMug 32×16 像素屏上的卡片类型、布局、图标、文字、动画和轮播规则；
- 系统接口、数据结构、同步机制、异常处理和分阶段落地计划。

本方案的核心目标不是把 Home Assistant 仪表盘缩小到 PixelMug 上，而是：

> 把整个家庭的设备状态和事件压缩成“一看就懂、有事就提醒”的超级 Mini 看板。

---

## 2. 产品定位

### 2.1 PixelMug 看板是什么

PixelMug 看板是 Home Assistant 家庭状态的极简可视化终端，主要解决三个问题：

1. **不用打开手机，也能快速知道家里现在怎样。**
2. **重要状态发生变化时，PixelMug 主动提醒。**
3. **用户接入不同品牌、不同数量、不同类型设备时，看板仍能自动适配。**

### 2.2 PixelMug 看板不是什么

PixelMug 看板不应该成为：

- Home Assistant 实体列表浏览器；
- 完整设备控制面板；
- 复杂图表展示终端；
- Home Assistant 原始 Dashboard 的缩小版本；
- 需要用户逐个配置实体才能工作的系统。

PixelMug 显示的是经过语义压缩后的“家庭事实”和“重要事件”，而不是原始数据。

### 2.3 核心产品原则

1. **标准卡片，动态绑定。**  
   卡片类型固定，绑定的 Home Assistant 实体根据用户实际设备自动变化。

2. **默认自动生成，允许少量修正。**  
   系统应自动完成大部分分类与聚合，用户只需处理歧义或偏好。

3. **按家庭语义分类，不按品牌分类。**  
   不关心 Philips、Tuya、Matter、ESPHome，而关心灯光、门窗、温度、能耗和安全。

4. **异常优先，活跃次之，常态最后。**

5. **一屏一个事实。**  
   32×16 屏幕不适合多组件 Dashboard，应突出单个核心信息。

6. **Connector 保持通道职责。**  
   HassExternBridge 上报全量信息，不承担 PixelMug 专属聚合逻辑。

7. **聚合逻辑集中在 Bubble Bot。**  
   这样规则可以持续演进，也可以复用于其他 PixelMug 设备和展示终端。

---

## 3. 总体架构

```mermaid
flowchart LR
    HA[Home Assistant Core] -->|Entity / Device / Area / State / Event| HB[HassExternBridge Connector]
    HB -->|全量透传| CLOUD[远程连接服务]
    CLOUD --> BOT[Bubble Bot]
    BOT --> NORMALIZER[HA 数据归一化]
    NORMALIZER --> CLASSIFIER[语义分类]
    CLASSIFIER --> AGG[聚合与去重]
    AGG --> CARD[卡片生成]
    CARD --> SCHEDULER[优先级与轮播调度]
    SCHEDULER --> PM[PixelMug]
    BOT --> WEB[移动 WebApp]
    WEB -->|用户编辑结果| BOT
```

### 3.1 组件职责

#### Home Assistant Core

提供：

- 当前实体状态；
- Entity Registry；
- Device Registry；
- Area Registry；
- Floor Registry；
- Label Registry；
- Service / Action；
- `state_changed` 等实时事件。

#### HassExternBridge Connector

职责：

- 建立 Home Assistant Core 与远程服务之间的出站 WebSocket 通道；
- 认证和会话维护；
- 转发受控的 Home Assistant API 请求和响应；
- 上报全量 Registry、State 和 Event；
- 不进行 PixelMug 业务分类；
- 不生成卡片；
- 不保存用户看板偏好。

#### Bubble Bot

职责：

- 获取并维护用户 Home Assistant 的完整数字模型；
- 归一化不同 Home Assistant 实体；
- 对实体、设备和区域进行语义分类；
- 去重、聚合和异常检测；
- 自动生成标准看板；
- 保存用户覆盖配置；
- 输出 PixelMug 卡片；
- 调度日常轮播、事件插播和告警占屏；
- 向 WebApp 提供分类结果和配置能力。

#### 移动 WebApp

职责：

- 展示 Bot 识别出的家庭结构；
- 展示自动分类和聚合结果；
- 预览 PixelMug 看板；
- 允许用户固定、隐藏、调整顺序、指定主实体和修改阈值；
- 处理 Bot 无法确定的歧义；
- 不要求用户理解复杂的 Home Assistant 内部概念。

#### PixelMug

职责：

- 接收已经生成好的标准卡片；
- 使用本地图标和动画资源渲染；
- 执行基础轮播；
- 接收实时插播和告警；
- 缓存最近一次有效看板；
- 网络中断时继续显示缓存内容。

---

## 4. 数据边界与全量上报

### 4.1 Connector 应上报的数据

Connector 应允许 Bubble Bot 获取以下全量信息：

#### 实例级信息

- Home Assistant 实例 ID；
- 实例名称；
- Home Assistant 版本；
- 时区；
- 单位制；
- 已加载组件；
- 当前运行状态。

#### Entity Registry

- `entity_id`；
- `unique_id`；
- `platform`；
- `device_id`；
- `area_id`；
- `name`；
- `original_name`；
- `icon`；
- `entity_category`；
- `device_class`；
- `disabled_by`；
- `hidden_by`；
- `labels`；
- `config_entry_id`。

#### 当前 State

- `entity_id`；
- `state`；
- `attributes`；
- `last_changed`；
- `last_updated`；
- `context`。

#### Device Registry

- `device_id`；
- `name`；
- `name_by_user`；
- `area_id`；
- `manufacturer`；
- `model`；
- `model_id`；
- `sw_version`；
- `hw_version`；
- `config_entries`；
- `identifiers`；
- `connections`；
- `via_device_id`；
- `labels`。

#### Area Registry

- `area_id`；
- `name`；
- `floor_id`；
- `icon`；
- `aliases`；
- `labels`；
- 区域温度实体；
- 区域湿度实体。

#### Floor Registry

- `floor_id`；
- `name`；
- `level`；
- `icon`；
- `aliases`。

#### Label Registry

- `label_id`；
- `name`；
- `icon`；
- `description`。

#### Service / Action

- domain；
- service；
- 字段；
- target 类型；
- selector；
- 是否支持 entity、device、area、label 目标。

#### 实时事件

第一阶段至少支持：

- `state_changed`；
- Registry 更新；
- Home Assistant 启动和停止；
- Connector 连接状态变化。

### 4.2 Connector 不应处理的内容

Connector 不应：

- 判断哪些实体应该进入 PixelMug；
- 将温度和湿度组合；
- 计算灯光开启数量；
- 判断门窗异常；
- 生成 PixelMug 图标；
- 保存用户的看板配置；
- 按 PixelMug 规则过滤实体；
- 决定事件优先级。

这样 Connector 可以作为通用 Home Assistant 外部桥接组件供其他开发者使用。

---

## 5. Bubble Bot 的内部数据模型

Bubble Bot 应建立一个标准化的 Home Assistant 数字模型。

### 5.1 标准实体模型

```json
{
  "entity_id": "sensor.living_room_temperature",
  "domain": "sensor",
  "platform": "esphome",
  "device_class": "temperature",
  "state_class": "measurement",
  "entity_category": null,
  "unit": "°C",
  "device_id": "device_123",
  "area_id": "living_room",
  "effective_area_id": "living_room",
  "labels": [],
  "name": "客厅温度",
  "state": 24.3,
  "raw_state": "24.3",
  "available": true,
  "last_changed": "2026-07-29T10:20:30Z",
  "last_updated": "2026-07-29T10:20:31Z",
  "attributes": {}
}
```

### 5.2 标准设备模型

```json
{
  "device_id": "device_123",
  "name": "客厅温湿度计",
  "area_id": "living_room",
  "manufacturer": "Example",
  "model": "TH-01",
  "semantic_types": [
    "environment_sensor"
  ],
  "entities": [
    "sensor.living_room_temperature",
    "sensor.living_room_humidity",
    "sensor.living_room_battery"
  ],
  "capabilities": {
    "temperature": 24.3,
    "humidity": 58,
    "battery": 72
  },
  "health": {
    "available": true,
    "low_battery": false
  }
}
```

### 5.3 标准区域模型

```json
{
  "area_id": "living_room",
  "name": "客厅",
  "floor_id": "floor_1",
  "icon": "living_room",
  "entity_ids": [],
  "device_ids": [],
  "summary": {
    "temperature": 24.3,
    "humidity": 58,
    "lights_on": 2,
    "openings_open": 0,
    "occupied": true,
    "active_climate": true
  }
}
```

### 5.4 用户覆盖模型

自动聚合结果不能直接覆盖用户选择，应将自动规则和用户覆盖分开保存：

```json
{
  "entity_id": "sensor.home_total_power",
  "overrides": {
    "hidden": false,
    "pinned": true,
    "semantic_role": "home_total_power",
    "display_name": "总功率",
    "preferred_card": "energy_power",
    "priority_adjustment": 10
  }
}
```

这样规则升级时，系统可以重新计算自动结果，同时保留用户选择。

---

## 6. Bubble Bot 聚合流程

### 6.1 流程总览

```mermaid
flowchart TD
    A[获取 Registry 与 States] --> B[合并标准实体]
    B --> C[过滤无效和噪声实体]
    C --> D[语义分类]
    D --> E[按 Device 去重]
    E --> F[按 Area 聚合]
    F --> G[生成家庭级事实]
    G --> H[生成候选卡片]
    H --> I[用户覆盖]
    I --> J[卡片评分]
    J --> K[生成最终看板]
```

### 6.2 第一步：合并 Registry 与 State

Bot 不能只使用 `get_states`，也不能只使用 Entity Registry。

应以 `entity_id` 为主键合并：

- Registry 提供稳定元数据；
- State 提供当前值；
- Device Registry 提供物理设备关系；
- Area Registry 提供空间关系；
- Label 提供用户语义。

### 6.3 第二步：计算有效 Area

实体的有效 Area 按以下优先级计算：

1. Entity Registry 的 `area_id`；
2. Device Registry 的 `area_id`；
3. 用户覆盖配置；
4. 未分配区域。

实体直接指定 Area 时，应覆盖设备的 Area。

### 6.4 第三步：默认过滤

以下实体默认不参与日常看板：

- `disabled_by` 不为空；
- `hidden_by` 不为空；
- `entity_category = config`；
- `entity_category = diagnostic`；
- 无状态且长期不可用；
- 无明确展示价值的系统内部实体；
- 重复镜像实体；
- 更新按钮、重启按钮和设置项。

但诊断实体不应完全删除，它们可以参与“系统健康”聚合，例如：

- 低电量；
- 设备离线；
- 固件可更新；
- Connector 异常。

### 6.5 第四步：语义分类

分类判断优先级：

1. 用户覆盖；
2. `device_class`；
3. domain；
4. `unit_of_measurement`；
5. `state_class`；
6. Service 能力；
7. Device 元数据；
8. Label；
9. 名称关键词；
10. 未分类。

建议的一级语义分类：

```text
environment
lighting
security
climate
energy
presence
appliance
cleaning
media
weather
health
system
unknown
```

建议的二级分类示例：

```text
environment.temperature
environment.humidity
environment.co2
environment.pm25
environment.air_quality

lighting.light
lighting.group

security.door
security.window
security.lock
security.garage
security.smoke
security.gas
security.water_leak
security.alarm

climate.hvac
climate.fan
climate.air_purifier

energy.power
energy.energy_today
energy.energy_total
energy.solar
energy.grid_import
energy.grid_export
energy.battery_storage

presence.person
presence.occupancy
presence.motion

appliance.washer
appliance.dryer
appliance.dishwasher
appliance.coffee_machine

cleaning.vacuum

media.player

health.battery
health.offline
health.update
```

### 6.6 第五步：按 Device 去重

同一物理设备的多个实体应组合成一个设备能力对象。

例如：

```text
客厅温湿度传感器
├── 温度
├── 湿度
├── 电池
├── 信号强度
└── 固件版本
```

日常看板只应生成一个环境事实：

```text
客厅 24° / 58%
```

低电量时再额外生成健康事件：

```text
客厅传感器电量低
```

### 6.7 第六步：生成区域聚合

每个 Area 应计算：

- 代表温度；
- 代表湿度；
- 空气质量；
- 开启灯数量；
- 打开门窗数量；
- 门锁状态；
- 是否有人；
- 是否有运动；
- 空调工作状态；
- 活跃家电；
- 异常数量；
- 离线设备数量。

#### 区域代表温度选择

优先级：

1. 用户指定的区域主温度；
2. Area 配置的温度实体；
3. 带 `pixelmug_primary` Label 的温度实体；
4. 主要环境设备；
5. 可用温度实体的中位数；
6. 无温度结果。

不要默认取平均值。中位数更能抵抗异常传感器。

#### 区域占用状态

优先级：

1. 明确的 occupancy/presence 实体；
2. Person 与区域绑定；
3. 多个运动传感器在时间窗口内的活动；
4. 不确定。

运动不等于持续有人，应使用过期窗口，例如最近 5 分钟有运动。

### 6.8 第七步：生成家庭级聚合

建议生成以下家庭事实：

- 当前开启灯数量；
- 当前打开门窗数量；
- 当前未锁门锁数量；
- 当前安全异常数量；
- 家庭主温度；
- 家庭主湿度；
- 当前总功率；
- 今日总用电；
- 低电量设备数量；
- 离线设备数量；
- 正在运行的家电；
- 当前有人在家；
- 当前活跃房间；
- 当前天气摘要。

### 6.9 能源聚合的特殊规则

能源数据很容易重复计算，不能简单累加所有功率实体。

家庭总功率选择优先级：

1. 用户指定为“家庭总功率”的实体；
2. Label 标记的总功率实体；
3. 明确对应总表、主电表或全屋用电的实体；
4. 不生成家庭总功率卡片。

只有在确定没有重复统计时，才允许对子设备功率求和。

### 6.10 生成候选卡片

每个有效事实可以生成一张或多张候选卡片，例如：

```text
lights_on_count
openings_open_count
unlocked_locks
home_temperature
home_humidity
home_power
low_battery_count
offline_device_count
active_appliance
area_summary
security_alert
arrival_event
appliance_complete
```

---

## 7. 卡片评分与调度

### 7.1 卡片优先级模型

建议使用可解释的评分机制：

```text
card_score =
    base_priority
  + severity_score
  + activity_score
  + recency_score
  + user_priority
  + context_score
  - duplication_penalty
  - fatigue_penalty
```

### 7.2 建议优先级

| 类型 | 基础优先级 |
|---|---:|
| 烟雾、燃气、漏水、报警 | 100 |
| 门锁卡住、车库门异常 | 90 |
| 门窗长时间打开 | 75 |
| 家电完成、人员到家 | 65 |
| 低电量、设备离线 | 55 |
| 活跃家电、空调运行 | 45 |
| 当前功率、太阳能 | 35 |
| 开启灯数量 | 25 |
| 温度、湿度 | 20 |
| 天气 | 15 |
| 全部正常状态 | 5 |

### 7.3 三层显示模式

#### Idle Loop：日常轮播

用于持续展示：

- 家庭温度；
- 湿度；
- 灯光数量；
- 功率；
- 活跃房间；
- 运行中的空调或家电。

建议：

- 每张 4～6 秒；
- 总卡片数 4～7 张；
- 同类卡片避免连续出现；
- 长时间无变化时降低刷新频率。

#### Event Overlay：事件插播

用于短时事件：

- 门打开；
- 人员到家；
- 洗衣完成；
- 扫地结束；
- 空调启动；
- 灯光场景切换。

建议：

- 显示 3～8 秒；
- 结束后恢复正常轮播；
- 同一事件设置冷却时间；
- 高频传感器变化不直接触发插播。

#### Alert Mode：告警占屏

用于：

- 烟雾；
- 燃气；
- 漏水；
- 安防报警；
- 门锁卡住；
- 严重温度异常。

建议：

- 持续占屏；
- 使用高辨识度动画；
- 状态恢复或用户确认后退出；
- PixelMug 断网时仍保留最近告警。

### 7.4 去抖与疲劳控制

必须防止 PixelMug 频繁闪烁：

- 运动传感器：30 秒内不重复提醒；
- 门磁：短于 1 秒的抖动忽略；
- 功率：只参与常态显示，不因每次变化插播；
- 灯光组：连续变化 1 秒后显示最终状态；
- 温湿度：跨过阈值或变化达到最小幅度才更新；
- 同一低电量提醒：每天最多主动提醒一次；
- 离线设备：持续离线一段时间后再提醒。

---

## 8. 自动看板生成

### 8.1 固定槽位模型

系统不固定具体实体，而是固定“语义槽位”。

建议默认槽位：

```text
Slot 0：紧急告警
Slot 1：家庭环境
Slot 2：家庭安全
Slot 3：灯光状态
Slot 4：能源
Slot 5：活跃设备
Slot 6：房间摘要
Slot 7：系统健康
```

每个槽位根据用户实际设备自动选择内容。

### 8.2 槽位填充示例

#### 家庭环境

候选顺序：

1. 用户固定温度；
2. 家庭主温度；
3. 客厅温度；
4. 室内温度中位数；
5. 天气温度；
6. 无卡片。

#### 灯光状态

只要存在 `light` 实体就可生成：

```text
开启数量 > 0：显示“灯 3 ON”
全部关闭：
- 默认隐藏；
- 用户固定时显示“灯 0 OFF”。
```

#### 家庭安全

候选顺序：

1. 烟雾、燃气、漏水；
2. 未锁门锁；
3. 打开门窗；
4. 全部正常时可显示 `SAFE`，但默认不占用轮播。

#### 能源

候选顺序：

1. 家庭总功率；
2. 今日用电；
3. 太阳能输出；
4. 家庭储能；
5. 不显示。

#### 活跃设备

仅在活动时生成：

- 空调制冷或制热；
- 扫地机器人清扫；
- 洗衣机运行；
- 烘干机运行；
- 媒体播放；
- 车库门动作中。

### 8.3 动态更新

以下变化应触发重新构建看板：

- 新增或删除 Entity；
- Device Area 调整；
- 用户修改 Label；
- 用户修改看板偏好；
- Home Assistant 重启后全量同步；
- 规则版本升级；
- 实体长期不可用或恢复。

普通状态变化只更新卡片值，不必重新进行完整分类。

---

## 9. 移动 WebApp 信息架构

WebApp 应让用户理解“系统识别出了什么”，而不是暴露复杂的 Home Assistant Registry。

建议包含五个一级页面：

1. **看板**
2. **家庭**
3. **事件**
4. **未分类**
5. **设置**

---

## 10. WebApp：看板页

### 10.1 页面目标

让用户直接看到 PixelMug 当前会展示什么。

### 10.2 页面结构

#### 当前 PixelMug 预览

使用 32×16 像素模拟器显示当前卡片。

支持：

- 自动播放；
- 暂停；
- 上一张；
- 下一张；
- 查看卡片来源；
- 查看显示时长。

#### 看板卡片列表

每张卡片显示：

- 图标；
- 卡片名称；
- 当前值；
- 数据来源；
- 优先级；
- 显示模式；
- 是否固定；
- 是否自动生成。

例如：

```text
[温度图标] 家庭温度
24°
来源：客厅温度
模式：日常轮播
```

```text
[灯图标] 灯光状态
3 ON
来源：12 个 light 实体
模式：日常轮播
```

### 10.3 用户操作

用户可以：

- 拖动调整常态卡片顺序；
- 固定卡片；
- 隐藏卡片；
- 设置“仅异常时显示”；
- 修改显示时长；
- 选择主数据源；
- 恢复自动选择；
- 预览卡片动画。

### 10.4 推荐交互

每张卡片右侧提供一个简洁菜单：

```text
固定到看板
调整顺序
更换数据源
仅异常显示
从看板隐藏
恢复自动
```

---

## 11. WebApp：家庭页

### 11.1 页面目标

展示 Bot 聚合后的家庭结构，帮助用户验证自动分类是否正确。

### 11.2 默认按 Area 展示

```text
一楼
├── 客厅
│   ├── 环境：24° / 58%
│   ├── 灯：2/5 开启
│   ├── 有人
│   └── 空调制冷
├── 厨房
│   ├── 温度：26°
│   └── 漏水：正常
└── 卧室
    ├── 环境：23° / 55%
    └── 灯：0/2
```

### 11.3 区域详情

区域页展示：

- 区域摘要；
- 识别出的设备；
- 主要环境传感器；
- 灯光；
- 门窗；
- 空调；
- 活跃家电；
- 未分类实体；
- 当前异常。

### 11.4 设备卡片

设备卡片应显示“设备”而不是所有实体：

```text
客厅温湿度计
类型：环境传感器
区域：客厅
数据：温度 24.3°、湿度 58%、电量 72%
```

点击后才展开原始 Entity。

### 11.5 用户可编辑内容

- 修改设备分类；
- 修改所属区域；
- 指定主要温度或湿度；
- 设为家庭总功率；
- 允许或禁止出现在看板；
- 将设备标记为重要；
- 将某个实体从设备组合中排除。

---

## 12. WebApp：分类浏览

除了按 Area，还应提供按语义分类查看：

```text
环境
灯光
安全
温控
能源
人员
家电
清洁
媒体
系统健康
```

每类展示：

- 已识别设备数量；
- 当前活跃数量；
- 异常数量；
- 聚合结果；
- 参与看板的卡片。

例如：

```text
灯光
12 个灯
3 个开启
4 个房间
看板卡片：灯光状态
```

---

## 13. WebApp：未分类与待确认

### 13.1 页面目标

把自动系统无法高置信度识别的内容集中展示，避免打扰普通用户。

### 13.2 待确认类型

- 同时匹配多个分类；
- 无 `device_class`；
- 名称模糊；
- 多个疑似家庭总功率；
- 多个疑似主温度；
- 无 Area；
- 一个 Device 中的实体关系异常；
- 状态格式不符合标准。

### 13.3 用户处理方式

提供明确选项，不要求用户输入规则：

```text
这是哪种设备？
- 灯
- 插座
- 风扇
- 家电
- 不用于看板
```

```text
哪个是家庭总功率？
- sensor.main_meter_power
- sensor.home_power
- 暂不设置
```

用户确认结果写入覆盖配置。

---

## 14. WebApp：事件页

展示最近事件和告警：

- 告警；
- 重要提醒；
- 家电完成；
- 人员到家或离开；
- 门窗变化；
- 系统离线；
- 看板插播记录。

每条事件显示：

- 时间；
- 图标；
- 简短描述；
- 来源；
- 是否曾在 PixelMug 显示；
- 显示时长；
- 当前是否恢复。

事件页同时可用于调试聚合和提醒规则。

---

## 15. WebApp：设置页

建议包含：

### 15.1 看板行为

- 日常卡片数量上限；
- 单张停留时长；
- 是否显示正常安全状态；
- 是否显示全部灯关闭；
- 是否显示天气；
- 夜间静默时间；
- 事件动画开关。

### 15.2 提醒设置

- 低电量阈值；
- 门窗打开多久后提醒；
- 离线多久后提醒；
- 温度过高或过低阈值；
- 湿度阈值；
- 功率异常阈值。

### 15.3 高级设置

- 恢复自动分类；
- 清除用户覆盖；
- 导出诊断信息；
- 查看规则版本；
- 查看 Connector 状态；
- 查看最后同步时间。

---

## 16. 用户编辑模型

用户编辑必须保持简单，并且尽量采用“覆盖自动结果”的方式。

### 16.1 支持的编辑动作

#### 实体或设备级

- 固定到看板；
- 从看板隐藏；
- 设置显示名称；
- 修改语义类型；
- 指定所属区域；
- 指定为主温度；
- 指定为主湿度；
- 指定为家庭总功率；
- 指定为重要安全设备；
- 只在异常时显示。

#### 卡片级

- 开关卡片；
- 调整顺序；
- 修改显示时间；
- 选择数据源；
- 设置优先级；
- 选择图标变体；
- 切换静态或动画模式。

#### 区域级

- 是否参与房间轮播；
- 选择区域图标；
- 选择区域主温度；
- 选择区域主湿度；
- 调整区域优先级。

### 16.2 自动与手动状态提示

WebApp 应明确标识：

```text
自动
用户指定
规则推荐
待确认
```

当用户使用“恢复自动”时，只删除该项用户覆盖，不影响其他配置。

### 16.3 规则升级兼容

规则升级后：

- 自动分类结果可以更新；
- 用户覆盖继续生效；
- 已删除的实体覆盖进入失效状态；
- 新实体自动参与匹配；
- 显示规则变化摘要。

---

## 17. PixelMug 卡片系统

## 17.1 卡片设计原则

1. 一屏只表达一个主要事实；
2. 图标优先于文字；
3. 数字优先于句子；
4. 使用短单位；
5. 标签最多 4～5 个拉丁字符或 1～2 个汉字；
6. 动画只用于状态或事件，不用于装饰；
7. 同类卡片保持统一布局；
8. 严重状态必须能通过形状和动画识别，不能只依赖颜色。

---

## 18. 32×16 基础布局

### 18.1 布局 A：图标 + 大数字

适用于温度、湿度、灯光数量、功率和电量。

```text
┌────────────────────────────────┐
│  12×12 图标     主要数字         │
│                 单位/短标签      │
└────────────────────────────────┘
```

建议坐标：

- 图标：`x=1..12, y=2..13`；
- 主数值：`x=15..31, y=1..8`；
- 单位或状态：`x=16..31, y=10..15`。

示例：

```text
[灯图标]   3
           ON
```

```text
[温度计]  24°
           LIV
```

```text
[闪电]   326
           W
```

### 18.2 布局 B：全屏状态图标

适用于漏水、烟雾、报警、开门和家电完成。

- 中央 12×12 或 16×14 动画；
- 底部短标签；
- 事件发生时使用 2～4 帧循环动画。

示例：

```text
中央：水滴和波纹
底部：LEAK
```

### 18.3 布局 C：区域摘要

适合单个 Area 的紧凑摘要：

```text
左侧：区域图标
右上：24°
右下：L2
```

其中：

- `24°`：区域温度；
- `L2`：2 盏灯开启；
- 若有人，可用图标角标代替文字。

### 18.4 布局 D：双值环境卡

适合温湿度：

```text
[温度图标] 24°
[湿度图标] 58%
```

由于屏幕高度只有 16，图标应缩小到 6×6 或使用简化符号。

### 18.5 布局 E：计数告警卡

```text
[电池图标]  2
             LOW
```

```text
[离线图标]  3
             OFF
```

---

## 19. 第一阶段标准卡片

### 19.1 家庭温度

数据：

- 代表温度；
- 来源 Area 或 Entity；
- 异常状态。

显示：

```text
[温度计] 24°
          HOME
```

状态：

- 正常：静态；
- 偏高：轻微热浪动画；
- 偏低：轻微雪花动画；
- 超阈值：事件插播。

### 19.2 家庭湿度

```text
[水滴] 58%
        HUM
```

### 19.3 灯光状态

```text
[灯泡] 3
       ON
```

规则：

- 仅统计有效 `light`；
- 全部关闭时默认隐藏；
- 用户固定后显示 `0 OFF`。

### 19.4 门窗状态

正常：

```text
[门] OK
```

异常：

```text
[门] 2
     OPEN
```

有打开项时提升优先级。

### 19.5 门锁状态

```text
[锁] 1
     UNLK
```

若全部锁定，默认隐藏。

### 19.6 当前功率

```text
[闪电] 326
        W
```

大于 999 W 时：

```text
1.2K
```

### 19.7 今日用电

```text
[能耗] 5.2
        KWH
```

### 19.8 低电量

```text
[电池] 2
       LOW
```

详情轮播可逐个显示：

```text
DOOR
12%
```

### 19.9 离线设备

```text
[断链] 3
       OFF
```

### 19.10 活跃空调

```text
[雪花] 24°
        COOL
```

或：

```text
[热浪] 22°
        HEAT
```

### 19.11 活跃家电

洗衣机：

```text
[滚筒动画] 32M
            WASH
```

扫地机器人：

```text
[机器人动画] RUN
```

### 19.12 区域摘要

```text
[客厅] 24°
       L2
```

---

## 20. 事件卡片

### 20.1 门打开

```text
[门开动画]
DOOR
```

若有多个门：

```text
2 OPEN
```

### 20.2 人员到家

```text
[人物进入动画]
HOME
```

如果允许显示昵称，只显示 2～4 个字符。

### 20.3 洗衣完成

```text
[星光滚筒]
DONE
```

### 20.4 扫地完成

```text
[机器人 + 对勾]
DONE
```

### 20.5 漏水

```text
[水滴波纹动画]
LEAK
```

持续占屏直到恢复或确认。

### 20.6 烟雾或燃气

```text
[烟雾动画]
SMOKE
```

属于最高优先级告警。

---

## 21. 图标与动画资源规范

### 21.1 图标尺寸

建议建立：

- 6×6：角标和双值卡；
- 8×8：区域卡；
- 12×12：常规卡；
- 16×16：全屏告警。

### 21.2 图标命名

```text
temperature
humidity
light
door
window
lock
power
energy
battery
offline
person
motion
climate_cool
climate_heat
washer
dryer
vacuum
smoke
gas
water_leak
alert
```

### 21.3 动画约束

- 2～6 帧；
- 6～12 FPS；
- 事件动画不超过 8 秒；
- 常态动画必须低频；
- 告警动画要明显但不能产生快速闪烁；
- 优先使用位移、呼吸和局部变化，不使用整屏高频闪动。

### 21.4 颜色语义

建议保持一致：

- 绿色：正常、完成；
- 蓝色：温度、湿度、制冷；
- 黄色：活动、提醒；
- 橙色：注意；
- 红色：告警；
- 白色：文字和中性信息；
- 灰色：离线或不可用。

颜色不能成为唯一编码，应配合图标和动画。

---

## 22. PixelMug 数据协议

Bubble Bot 不应向 PixelMug 发送原始 Entity，而应发送标准卡片。

### 22.1 看板快照

```json
{
  "type": "dashboard_snapshot",
  "version": 1,
  "dashboard_id": "home_default",
  "generated_at": 1785336000,
  "cards": [
    {
      "card_id": "home_temperature",
      "template": "icon_value",
      "icon": "temperature",
      "value": "24",
      "unit": "°",
      "label": "HOME",
      "severity": "normal",
      "duration_ms": 5000,
      "animation": null
    },
    {
      "card_id": "lights_on",
      "template": "icon_value",
      "icon": "light",
      "value": "3",
      "unit": "",
      "label": "ON",
      "severity": "normal",
      "duration_ms": 4000,
      "animation": null
    }
  ]
}
```

### 22.2 实时卡片更新

```json
{
  "type": "card_update",
  "card_id": "lights_on",
  "value": "4",
  "label": "ON",
  "updated_at": 1785336012
}
```

### 22.3 事件插播

```json
{
  "type": "event_overlay",
  "event_id": "evt_123",
  "priority": 70,
  "card": {
    "template": "fullscreen_alert",
    "icon": "door",
    "label": "DOOR",
    "animation": "door_open",
    "severity": "warning",
    "duration_ms": 5000
  }
}
```

### 22.4 持续告警

```json
{
  "type": "alert_start",
  "alert_id": "alert_leak_kitchen",
  "priority": 100,
  "card": {
    "template": "fullscreen_alert",
    "icon": "water_leak",
    "label": "LEAK",
    "animation": "water_leak",
    "severity": "critical"
  }
}
```

恢复：

```json
{
  "type": "alert_end",
  "alert_id": "alert_leak_kitchen"
}
```

---

## 23. 同步与缓存策略

### 23.1 Bot 侧

- Connector 建立连接后执行一次完整同步；
- Bot 保存 Registry 快照；
- 状态变化使用增量更新；
- Registry 变化触发局部重建；
- 定期执行一致性校验；
- Home Assistant 重启后重新完整同步。

### 23.2 PixelMug 侧

- 缓存最近一次完整看板；
- 网络断开时继续轮播；
- 显示一个低优先级离线角标；
- 已启动的告警在未收到恢复消息前保持；
- 收到新的 snapshot 后原子替换旧看板；
- 事件插播不写入长期看板。

---

## 24. 隐私与安全

尽管 Connector 上报全量信息，仍应做好数据边界控制。

### 24.1 Bot 侧数据最小化

- 只持久化聚合所需字段；
- 原始状态设置合理保留期限；
- 敏感属性默认不进入卡片；
- 摄像头图像、录音、门锁码等不进入 PixelMug；
- Person 名称默认可匿名化；
- 用户可关闭特定类别同步。

### 24.2 控制能力分离

第一阶段 PixelMug 建议只读，不提供直接设备控制。

未来增加控制时：

- 卡片展示和控制授权分离；
- 只开放 allowlist Action；
- 高风险动作需要二次确认；
- 门锁、报警、车库门默认禁止远程直接操作；
- Bot 不允许任意透传 Home Assistant WebSocket 命令。

---

## 25. 异常和边界情况

### 25.1 多个实体表达同一状态

例如一个灯同时存在：

- 单灯 Entity；
- 灯组 Entity；
- Area 聚合 Entity。

Bot 应避免同时统计。优先使用物理设备实体，灯组仅作为控制能力，不计入单灯数量。

### 25.2 无 Area

未分配区域的设备：

- 可以进入家庭级聚合；
- 不进入房间轮播；
- WebApp 提醒用户分配区域；
- 用户可以在 WebApp 中设置虚拟区域。

### 25.3 `unknown` 与 `unavailable`

- 短时 `unknown` 不立即离线；
- 持续 `unavailable` 进入健康聚合；
- 恢复后自动消除；
- 关键安全设备离线要提高优先级。

### 25.4 用户重命名

分类不能依赖固定名称。名称只用于展示和最后兜底。

### 25.5 极大量实体

Bot 应：

- 先按 Registry 元数据过滤；
- 对事件进行批处理；
- 只对有变化的设备重新聚合；
- 对高频传感器限流；
- 使用版本化缓存。

---

## 26. MVP 范围

### 26.1 第一阶段支持的分类

- 温度；
- 湿度；
- 灯光；
- 门窗；
- 门锁；
- 漏水、烟雾等安全告警；
- 当前总功率；
- 低电量；
- 离线设备；
- 空调状态；
- 扫地机器人；
- 洗衣机等活跃家电。

### 26.2 第一阶段卡片

- 家庭温度；
- 家庭湿度；
- 灯光数量；
- 门窗状态；
- 门锁状态；
- 当前功率；
- 低电量；
- 离线设备；
- 活跃空调；
- 活跃家电；
- 安全告警；
- 区域摘要。

### 26.3 第一阶段 WebApp

- 当前看板预览；
- 卡片列表；
- 按 Area 浏览；
- 按分类浏览；
- 固定、隐藏、排序；
- 指定主温度、主湿度和总功率；
- 未分类实体确认；
- 事件记录；
- 基础提醒阈值。

---

## 27. 第二阶段

- 天气卡片；
- 人员到家和离开；
- 活跃房间；
- 媒体播放；
- 太阳能和家庭储能；
- 用户自定义卡片；
- 多个 PixelMug 使用不同看板；
- 基于时间段的看板；
- 夜间模式；
- 根据杯子所在位置显示对应 Area；
- 安全的轻量控制；
- Bot 自动学习用户保留和隐藏偏好。

---

## 28. 建议的开发模块

Bubble Bot 可以拆分为：

```text
ha-sync
├── registry-sync
├── state-store
└── event-consumer

ha-model
├── entity-normalizer
├── device-builder
├── area-builder
└── override-store

semantic-engine
├── rule-matcher
├── classifier
├── confidence
└── ambiguity-detector

aggregation-engine
├── device-aggregator
├── area-aggregator
├── home-aggregator
└── health-aggregator

dashboard-engine
├── candidate-generator
├── card-builder
├── card-scorer
├── scheduler
└── event-policy

pixelmug-protocol
├── snapshot
├── card-update
├── overlay
├── alert
└── renderer-contract

webapp-api
├── dashboard
├── home-model
├── overrides
├── events
└── settings
```

---

## 29. 验收标准

### 自动聚合

- 同一物理设备的诊断实体不会生成多张日常卡片；
- 接入新灯后，灯光数量自动更新；
- 新增 Area 后，区域页自动出现；
- 没有能源设备的用户不会看到空能源卡；
- 多个功率实体不会被盲目累加；
- 安全告警优先于所有日常卡片。

### WebApp

- 用户可以在 3 步内隐藏一张卡片；
- 用户可以指定家庭主温度；
- 用户可以预览 PixelMug 实际显示效果；
- 未分类实体有清晰的处理入口；
- 用户可随时恢复自动配置。

### PixelMug

- 常态看板最多 7 张卡片；
- 主要信息在 1 秒内可理解；
- 告警不依赖长文本；
- 断网后仍可显示最近看板；
- 同一高频事件不会持续打扰用户。

---

## 30. 最终产品定义

PixelMug Home Assistant 看板不是一个缩小的控制面板，而是一套家庭状态压缩系统：

```text
全量 Home Assistant 信息
        ↓
Bubble Bot 理解家庭语义
        ↓
设备去重、区域聚合、异常识别
        ↓
生成少量标准卡片
        ↓
PixelMug 一眼展示
```

最终用户体验应当是：

- 平时抬眼看到温度、灯光、能耗和正在运行的设备；
- 有门没关、设备没电或家电完成时得到简短提醒；
- 出现漏水、烟雾等严重问题时立即看到告警；
- 新增 Home Assistant 设备后，看板自动适配；
- 只有在自动识别有歧义时，用户才需要进入 WebApp 处理。

一句话总结：

> PixelMug 把复杂的 Home Assistant 家庭压缩成几条最值得看见的状态，并在真正有事时主动提醒。
