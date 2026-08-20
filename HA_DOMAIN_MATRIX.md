# Home Assistant 标准 Entity Profile

本文记录轻量级 HA WebApp 和 PixelMug 看板采用的 Entity 范围。数据基线为本地 Home Assistant Core `2026.8.0.dev0`。

## 核心原则

- 只建模具有稳定 HA Entity Contract 的实体。
- 展示标准状态，并为标准能力提供 UI Feature 和语义 Action。
- 厂商专有 Service 和没有 Entity 的系统 Service 不进入标准 UI。
- 未知 Domain 仍可作为 Generic 只读 Entity 展示。

Bridge 中的权威清单是 [`HA_STANDARD_ENTITY_DOMAINS`](../jeejio-bubble/devices/hass/HAEntityContractCatalog.js)，当前共 52 个。

## A 类：标准设备和数据 Entity（34）

| 类型 | Domain |
|---|---|
| 控制/设备 | `alarm_control_panel`, `button`, `climate`, `cover`, `fan`, `humidifier`, `lawn_mower`, `light`, `lock`, `media_player`, `remote`, `scene`, `siren`, `switch`, `vacuum`, `valve`, `water_heater` |
| 标准输入 | `date`, `datetime`, `number`, `select`, `text`, `time` |
| 只读/数据 | `binary_sensor`, `calendar`, `camera`（仅快照）, `device_tracker`, `event`, `geo_location`, `image`, `sensor`, `weather` |
| 列表数据 | `todo` |

## B 类：HA Core Entity 和 Helper（18）

| 类型 | Domain |
|---|---|
| Core 应用对象 | `alert`, `automation`, `group`, `person`, `plant`, `schedule`, `script`, `sun`, `tag`, `zone` |
| Helper | `counter`, `input_boolean`, `input_button`, `input_datetime`, `input_number`, `input_select`, `input_text`, `timer` |

## 明确排除

以下 Entity Platform 更接近处理引擎或基础设施，不进入轻量前端标准 Profile：

`ai_task`, `assist_satellite`, `conversation`, `infrared`, `notify`, `radio_frequency`, `stt`, `tts`, `wake_word`

以下旧式或专业复合 Entity 不投入专用 UI，可使用 Generic 只读展示：

`air_quality`, `image_processing`

## 与 Service Domain 的关系

标准 UI 从 Entity Contract 出发。Service Registry 只用于验证某个语义 Action 的底层 Service Binding 当前是否存在。

运行时 `serviceDomains` 可能包含 `zha`、`recorder`、`homeassistant` 或厂商 Domain；这些不代表需要建立 Entity UI。Bot 如确实需要调用非标准 Service，应使用 `hass.raw.callService()`，该能力不会暴露给 WebApp。
