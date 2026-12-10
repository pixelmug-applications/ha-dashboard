# Home Assistant for PixelMug

[English](README.md)

用 WebApp 配置 PixelMug 的家庭状态看板和自动化提醒。看板列出可展示的 HASS 实体，可按类型筛选并勾选同步到杯子的状态。开关、门锁和传感器有专用图标，其余实体使用通用图标和状态文字。提醒由 HASS 自动化定义。设备控制、家庭浏览和自动化编辑在 Home Assistant 中完成。

## 运行

- **局域网直连**。在与 Home Assistant 同一局域网内，用 PixelMug Studio 或自己的环境部署 HA Dashboard。
- **官方 Relay**。使用 PixelMug 官方部署的 HA Dashboard，通过邀请码兑换 Connector 配置，并在家里的 Home Assistant OS 中安装和启动 Connector。

部署、授权、邀请码兑换和 Connector 配置步骤见 [LAN 与 Relay 连接指南](docs/connection-modes.md)。在冒泡私聊中发送 `/ha` 可打开面板，发送 `/ha_status` 可查看已保存的连接。

Bot 通过官方 `home-assistant-js-websocket` 读取 Home Assistant 状态和注册表，并收发提醒事件。Relay 连接使用应用内的 `bot/hass-external-client.js` 接入中继隧道。WebApp 由 Studio 静态托管，配置请求走 Bubble WebApp Gateway，杯端状态和提醒走 `mpyVmEvent` 和 `talMpyPushMessage`。

Bot 和 WebApp 支持简体中文和英文。Bot 根据冒泡会话或用户语言选择回复，缺少语言信息时读取可选的 `APP_LOCALE`，再回退到英文。WebApp 使用 Vue 3 + Vite，根据冒泡提供的 `JeeWeb.Language` 显示界面。

## 数据与控制边界

Bot 持有 HASS 连接与凭据。WebApp 只读取可加入杯端看板的实体和带 PixelMug 标签的自动化，并写入杯端配置或提醒订阅。

## 测试

### PixelMug 自动化提醒

1. 将 [通用确认提醒蓝图](docs/blueprints/automation/pixelmug/actionable_notification.yaml) 复制到 Home Assistant 配置目录下的 `blueprints/automation/pixelmug/`，再用它创建自动化。也可以从 [自动化示例](docs/automation/README.md) 复制一份完整配置到自动化编辑器。
2. 在 HASS 中给创建好的自动化实体加上 `PixelMug` 标签，标签名称忽略大小写。
3. 在 WebApp 的「设置 → 提醒设置」开启这条自动化的提醒。如果会话绑定了多只杯子，
   可以选择接收设备。点「保存配置」后，Bot 保存订阅并下发杯端提醒和音效设置。
4. 在杯端安装当前版本的 MPS，触发自动化。杯子只接收当前家庭的提醒，换家庭时清除上一家庭的提醒。
   仅提醒显示倒计时，点击可提前关闭。
   确认提醒在屏幕底部显示跳动的箭头，轻触后 HASS 执行确认分支，超时则由 HASS 处理。

[自动化示例](docs/automation/README.md) 里有安装步骤和自定义提醒的事件格式。

## 杯端配置与协议

Studio 注入 `STUDIO_MPS_ID` 和 `STUDIO_MPS_VERSION`，WebApp 用它们启动当前会话绑定的杯端应用。
WebApp 从 Bot 读取已保存配置。看板实体、轮播方式、提醒订阅、提醒音效与音量都通过同一个「保存配置」提交。按钮上的笔形图标表示有未保存的改动。杯子离线时 Bot 可先保存，杯子重新请求同步后会收到最新版本。

Bot 按家庭保存看板配置，杯子只轮播当前打开的家庭。打开另一个家庭时，Bot 会通过 `HAD1|CFG` 分片下发该家庭的配置。杯子收齐后一次写入并回报 `CFGACK`。页面会在收到确认后显示已同步。杯端用 `SYNC` 报告已应用版本，用 `GET` 请求单个实体的最新状态。实时 `STATE`、提醒 `NOTICE` / `NOTIFY` 和触摸确认 `ACK` 仍走原有设备消息通道。

可展示的实体类型、属性、格式和杯端图标映射由 [common/board-display.json](common/board-display.json) 定义。杯端从 [board-icons.png](mpy/assets/board-icons.png) 读取图标，在看板左侧的 8 × 16 像素区域显示。

自定义实体规则、杯端文字或图标，可参阅 [状态看板扩展指南](docs/board-display.md)。

第三方资源见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。
