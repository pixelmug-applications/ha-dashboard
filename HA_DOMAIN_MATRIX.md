# Home Assistant 与 HassBridge Domain 对照表

本文档按源码口径对比 Home Assistant 支持的标准 Entity Platform 与 HassBridge 已建模的 Entity Domain，不依赖任何正在运行的 Home Assistant 实例。

## 数据来源与口径

- Home Assistant Core：`2026.8.0.dev0`，工作区提交基线 `2026.7.3-1246-g0009d057602`。
- HA 标准 Entity Platform：[`EntityPlatforms`](../home-assistant/core/homeassistant/generated/entity_platforms.py)。
- Bridge 建模 Domain：[`HA_STANDARD_DOMAIN_CONTRACTS`](../jeejio-bubble/devices/hass/HADomainCatalog.js)。
- Core Action：对应 `homeassistant/components/<domain>/services.yaml` 中声明的顶层 Service/Action。

需要特别区分：

- `domains` 在运行时表示某个实例当前 Entity 实际使用的 Domain；本文的“HA Entity Platform”表示 HA Core 源码支持的标准 Entity 类型。
- `modeledDomains` 表示 Bridge 为 Bot/WebApp 提供了设计时语义、参数 Schema 和 UI 提示的 Domain。
- `serviceDomains` 在运行时来自 HA `get_services`，取决于实例加载了哪些 Integration，无法形成一个固定的全局清单。下表的“Core 标准 Service/Action”只列源码中与这些 Entity Domain 直接对应的静态声明。
- Bridge 的语义 Action 不一定与 HA Service 一一同名。例如 Bridge 的 `light.setBrightness` 最终会映射为带亮度参数的 `light.turn_on`。

## 汇总

| 集合 | 数量 | 说明 |
|---|---:|---|
| HA 标准 Entity Platform | 45 | HA Core 可供 Integration 实现的标准 Entity 类型 |
| Bridge 已建模 Domain | 46 | Bubble Bot/WebApp 可在设计时直接使用的 Domain Contract |
| 两者交集 | 32 | HA 标准且 Bridge 已建模 |
| HA 标准但 Bridge 未建模 | 13 | 当前 Bridge 的标准 Entity 覆盖缺口 |
| Bridge 额外建模 | 14 | HA 系统对象、Helper 和应用对象，不属于 `EntityPlatforms` 枚举 |
| 合并后的不同 Domain | 59 | 下表总行数 |

## 完整对照表

`—` 表示该集合中不存在，或 Core 没有对应的静态 `services.yaml`；它不表示第三方 Integration 运行时绝对不会注册同名 Service。

| Domain | HA Entity Platform | Bridge modeled | Core 标准 Service/Action |
|---|:---:|:---:|---|
| `ai_task` | ✓ | — | `generate_data`, `generate_image` |
| `air_quality` | ✓ | — | — |
| `alarm_control_panel` | ✓ | ✓ | `alarm_arm_away`, `alarm_arm_custom_bypass`, `alarm_arm_home`, `alarm_arm_night`, `alarm_arm_vacation`, `alarm_disarm`, `alarm_trigger` |
| `assist_satellite` | ✓ | — | `announce`, `ask_question`, `start_conversation` |
| `automation` | — | ✓ | `reload`, `toggle`, `trigger`, `turn_off`, `turn_on` |
| `binary_sensor` | ✓ | ✓ | — |
| `button` | ✓ | ✓ | `press` |
| `calendar` | ✓ | ✓ | `create_event`, `get_events` |
| `camera` | ✓ | ✓ | `disable_motion_detection`, `enable_motion_detection`, `play_stream`, `record`, `snapshot`, `turn_off`, `turn_on` |
| `climate` | ✓ | ✓ | `set_fan_mode`, `set_humidity`, `set_hvac_mode`, `set_preset_mode`, `set_swing_horizontal_mode`, `set_swing_mode`, `set_temperature`, `toggle`, `turn_off`, `turn_on` |
| `conversation` | ✓ | — | `process`, `reload` |
| `counter` | — | ✓ | `decrement`, `increment`, `reset`, `set_value` |
| `cover` | ✓ | ✓ | `close_cover`, `close_cover_tilt`, `open_cover`, `open_cover_tilt`, `set_cover_position`, `set_cover_tilt_position`, `stop_cover`, `stop_cover_tilt`, `toggle`, `toggle_cover_tilt` |
| `date` | ✓ | ✓ | `set_value` |
| `datetime` | ✓ | ✓ | `set_value` |
| `device_tracker` | ✓ | ✓ | `see` |
| `event` | ✓ | ✓ | — |
| `fan` | ✓ | ✓ | `decrease_speed`, `increase_speed`, `oscillate`, `set_direction`, `set_percentage`, `set_preset_mode`, `toggle`, `turn_off`, `turn_on` |
| `geo_location` | ✓ | — | — |
| `group` | — | ✓ | `reload`, `remove`, `set` |
| `humidifier` | ✓ | ✓ | `set_humidity`, `set_mode`, `toggle`, `turn_off`, `turn_on` |
| `image` | ✓ | — | `snapshot` |
| `image_processing` | ✓ | — | `scan` |
| `infrared` | ✓ | — | — |
| `input_boolean` | — | ✓ | `reload`, `toggle`, `turn_off`, `turn_on` |
| `input_button` | — | ✓ | `press`, `reload` |
| `input_datetime` | — | ✓ | `reload`, `set_datetime` |
| `input_number` | — | ✓ | `decrement`, `increment`, `reload`, `set_value` |
| `input_select` | — | ✓ | `reload`, `select_first`, `select_last`, `select_next`, `select_option`, `select_previous`, `set_options` |
| `input_text` | — | ✓ | `reload`, `set_value` |
| `lawn_mower` | ✓ | ✓ | `dock`, `pause`, `start_mowing` |
| `light` | ✓ | ✓ | `toggle`, `turn_off`, `turn_on` |
| `lock` | ✓ | ✓ | `lock`, `open`, `unlock` |
| `media_player` | ✓ | ✓ | `browse_media`, `clear_playlist`, `join`, `media_next_track`, `media_pause`, `media_play`, `media_play_pause`, `media_previous_track`, `media_seek`, `media_stop`, `play_media`, `repeat_set`, `search_media`, `select_sound_mode`, `select_source`, `shuffle_set`, `toggle`, `turn_off`, `turn_on`, `unjoin`, `volume_down`, `volume_mute`, `volume_set`, `volume_up` |
| `notify` | ✓ | — | `notify`, `persistent_notification`, `send_message` |
| `number` | ✓ | ✓ | `set_value` |
| `person` | — | ✓ | `reload` |
| `radio_frequency` | ✓ | — | — |
| `remote` | ✓ | ✓ | `delete_command`, `learn_command`, `send_command`, `toggle`, `turn_off`, `turn_on` |
| `scene` | ✓ | ✓ | `apply`, `create`, `delete`, `reload`, `turn_on` |
| `script` | — | ✓ | `reload`, `toggle`, `turn_off`, `turn_on` |
| `select` | ✓ | ✓ | `select_first`, `select_last`, `select_next`, `select_option`, `select_previous` |
| `sensor` | ✓ | ✓ | — |
| `siren` | ✓ | ✓ | `toggle`, `turn_off`, `turn_on` |
| `stt` | ✓ | — | — |
| `sun` | — | ✓ | — |
| `switch` | ✓ | ✓ | `toggle`, `turn_off`, `turn_on` |
| `text` | ✓ | ✓ | `set_value` |
| `time` | ✓ | ✓ | `set_value` |
| `timer` | — | ✓ | `cancel`, `change`, `finish`, `pause`, `reload`, `start` |
| `todo` | ✓ | ✓ | `add_item`, `get_items`, `remove_completed_items`, `remove_item`, `update_item` |
| `tts` | ✓ | — | `clear_cache`, `say`, `speak` |
| `update` | ✓ | ✓ | `clear_skipped`, `install`, `skip` |
| `vacuum` | ✓ | ✓ | `clean_area`, `clean_spot`, `locate`, `pause`, `return_to_base`, `send_command`, `set_fan_speed`, `start`, `start_pause`, `stop`, `toggle`, `turn_off`, `turn_on` |
| `valve` | ✓ | ✓ | `close_valve`, `open_valve`, `set_valve_position`, `stop_valve`, `toggle` |
| `wake_word` | ✓ | — | — |
| `water_heater` | ✓ | ✓ | `set_away_mode`, `set_operation_mode`, `set_temperature`, `turn_off`, `turn_on` |
| `weather` | ✓ | ✓ | `get_forecast`, `get_forecasts` |
| `zone` | — | ✓ | `reload` |

## HA 标准但 Bridge 尚未建模

共 13 个：

`ai_task`, `air_quality`, `assist_satellite`, `conversation`, `geo_location`, `image`, `image_processing`, `infrared`, `notify`, `radio_frequency`, `stt`, `tts`, `wake_word`

这不代表 Bridge 看不到这些 Entity。未知 Domain 仍可作为通用 Entity 展示状态，但没有稳定的设计时 Action Contract 和专用 GUI。

## Bridge 额外建模的 Entity Domain

共 14 个：

| 类型 | Domain |
|---|---|
| HA 系统对象 | `person`, `sun`, `zone` |
| Helper | `counter`, `input_boolean`, `input_button`, `input_datetime`, `input_number`, `input_select`, `input_text`, `timer` |
| HA 应用对象 | `automation`, `group`, `script` |

这些 Domain 不在 HA 的标准 `EntityPlatforms` 枚举中，但会作为真实 Entity 出现在 HA 状态机里，对 Bot 自动化和 Dashboard 仍然重要，因此 Bridge 主动进行了建模。

## 关于完整 serviceDomains

HA Core 当前包含大量 Integration，每个 Integration 都可以使用自己的 Domain 动态注册 Service。例如 `zha`, `mqtt`, `homeassistant`, `recorder` 等 Service Domain 并不是 Entity Domain。第三方 Integration 还可以继续扩展，所以不存在一个与 HA Entity Platform 类似、固定且封闭的全局 `serviceDomains` 集合。

Bridge 运行时报告中的：

```text
serviceDomains = Object.keys(get_services_response)
```

只表示当前 HA 实例在当前时刻已经加载的 Service Domain。它适合用于运行时校验和审计，不应作为 Dashboard 设计时 Entity Catalog。
