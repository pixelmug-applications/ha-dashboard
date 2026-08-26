# HA Dashboard

一个运行在 Bubble Bot WebApp 中的轻量级 Home Assistant 前端。当前版本只负责：

- 按设备、楼层、区域和标签浏览 Home Assistant 实体；
- 实时展示 Entity 状态；
- 在卡片上执行常用快捷操作；
- 按 HassBridge 下发的标准 Entity Contract、Capability 与 Feature 渲染卡片和详情操作；
- 使用与 Home Assistant 相同版本的 Material Design Icons，尊重用户和 Integration 的动态图标；
- 为灯光、温控、窗帘、风扇、媒体、安防等常用 Domain 提供 HA 风格的 Tile Feature 和专用控制；
- 详情面板提供控制、最近 24 小时历史和实体信息三个轻量页面，并组合短期状态、长期统计与 Logbook 事件。

它不提供 Home Assistant 登录、集成安装、设备配置和自动化编辑。HA Long-Lived Access Token 只保存在 Bot 进程中，不会发送给 WebApp。状态变化提醒和 PixelMug Mini 看板将在后续阶段实现。

## 运行

1. 安装依赖并构建 Vue WebApp：`npm install && npm run build`。
2. 将 `bot/config.example.js` 复制为 `bot/config.js`。
3. 填写 Bubble Bot token、HA 局域网地址、HA Long-Lived Access Token、`hassExtern` 的公网 WebSocket origin 与 token，以及手机可访问的 `webapp.host`。
4. 根据需要配置 `allowedUsers`；可填写 Bubble 用户的 id、userId、name 或 userName。留空表示所有能访问 Bot 的用户均可控制。
5. 在本目录运行：

   ```shell
   npm start
   ```

6. 向 Bot 发送 `/ha`，选择“局域网面板”或“外网面板”；发送 `/ha_status` 查看两条 HA 链路的模型摘要。

外网模式使用 `HassExternalBridge`，配置中的 `hassExtern.baseUrl` 只包含
`ws://` 或 `wss://` origin，SDK 会添加 `/user/connect`。LAN gateway 使用
`ha.*`，external gateway 使用 `ha.external.*`，两者的 WebApp 会话和事件
互不覆盖。两个按钮使用同一份由 `webapp.host` 和 `webapp.port` 组成的面板
URL，外网按钮只额外附加 `bridge=external` 来切换数据通道。

WebApp 使用 Vue 3 + Vite。语言环境只读取 Bubble 提供的 `JeeWeb.Language`：值为 `zh-CN` 时使用中文，否则使用 `en-US`，不使用浏览器语言推断或本地持久化。

环境变量 `HASS_BASE_URL`、`HASS_TOKEN`、`BUBBLE_BOT_TOKEN`、`HA_DASHBOARD_HOST` 和 `HA_DASHBOARD_PORT` 可覆盖对应配置。

## 数据和控制边界

```text
HA Core ←→ HassBridge / Entity Contract Catalog ←→ HassWebAppGateway ←→ Bubble WebApp
            token 与能力校验在 Bot                  只接收视图模型
```

四个标签页不建立四份数据：它们是同一份 Entity 集合的不同索引。页面始终显示 Registry 中已经存在的 Device、Floor、Area 和 Label，点击分组后才展开 Entity；即使分组为空也保留。未分配 Entity 不混入任何兜底分组。Entity 的有效 Area/Floor 由 HassBridge 计算；Label 可多选，因此同一 Entity 可以出现在多个标签组中。

卡片和详情面板以 SDK 下发的 `cardFeatures`、`detailFeatures`、`capabilities` 和 `actionAvailability` 为唯一控制模型，不在 WebApp 中重新维护一套 Domain/Service 能力表。未知 Domain 仍可展示只读状态，但不会向用户暴露任意原始 service call。

图标解析和历史读取均由 Bot 暴露受限接口：WebApp 不能直接访问 HA Token，也不能执行任意 HA WebSocket 命令。历史、统计与 Logbook 请求固定为已知单个 Entity，时间窗口限制在 1–168 小时。MDI SVG 通过 `/mdi/<name>.svg` 按需提供，不会整体打入 WebApp bundle。

## 测试

```shell
npm test
```

测试不需要正在运行的 Home Assistant。

## PixelMug switch demo

Set the published application identifier and version in `bot/config.js`:

```js
mpsID: "YOUR_PUBLISHED_MPS_ID",
mpsVersion: "1.1.0",
```

`MPS_ID` and `MPS_VERSION` environment variables override these values. The bot
adds both values to its dashboard URLs. When the WebApp opens, its landing page
finds the PixelMugS1 bound to the Bubble chat and runs `talMpyExecOneScript` to
install or open that exact application version. The WebApp device transport is
used directly; no separate pairing workflow is presented.

Lock configuration lives in the entity detail panel's `PixelMug` tab. The
carousel switch gates the display name and notification switch; notification
sound is only available when notifications are enabled. `Sync to PixelMug`
sends the complete setting to the running MPY app over BLE and then persists
the matching bot subscription. Send `/bindDevice` first when the chat has no
mug binding. Records are scoped by Bubble chat, HA connection (`lan` or
`external`), physical mug, and entity ID.

Install and run the MicroPython app in `mpy/` on the mug. It uses the compact
`HAD1` protocol over `talMpyPushMessage` and `mpyVmEvent`:

- `SUB` / `REMOVE` synchronize the locally persisted entity list.
- `GET` lets the mug request the current state for the entity being displayed.
- `STATE` refreshes the domain-specific carousel renderer.
- `EVENT` opens a 30-second reminder when that entity has notifications enabled.

The BLE app protocol is `HaDashboard` version `1.1.0`; its
`haDashboardSetEntity` command persists `source`, `entityId`, `domain`,
`displayName`, `enabled`, `notificationsEnabled`, and `soundEnabled`.
The MPY main loop dispatches carousel drawing to `draw_<domain>_card`; the
first renderer is `draw_lock_card`, using the two sprites in
`assets/icons.png`. Reminder cards scroll `From: <display name>`, can be
dismissed by touch, and focus the affected entity immediately afterward.
