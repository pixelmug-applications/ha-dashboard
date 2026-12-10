# Home Assistant for PixelMug

[简体中文](README.zh-CN.md)

Use the WebApp to configure a home state board and automation reminders for PixelMug. Filter eligible Home Assistant entities by type and choose which ones to show on the mug. Switches, locks, and sensors have dedicated icons, while other entities can display a generic icon and state text. Home Assistant automations define reminders. Browse and control devices, and edit automations, in Home Assistant.

## Getting started

- **Local network**. Deploy HA Dashboard with PixelMug Studio or in your own environment on the same local network as Home Assistant.
- **Official Relay**. Use HA Dashboard hosted by PixelMug. Redeem an invitation code to get your Connector configuration, then install and start Connector on your Home Assistant OS host.

See the [LAN and Relay connection guide](docs/connection-modes.md) for deployment, authorization, invitation redemption, and Connector setup. In a private Bubble chat, send `/ha` to open the dashboard or `/ha_status` to view saved connections.

The Bot uses the official `home-assistant-js-websocket` library to read Home Assistant states and registries and exchange reminder events. Relay connections use the app's `bot/hass-external-client.js` to reach Home Assistant through the tunnel. Studio serves the WebApp as a static site. Configuration requests go through the Bubble WebApp Gateway. State updates and reminders use the `mpyVmEvent` and `talMpyPushMessage` device channels.

The Bot and WebApp support Simplified Chinese and English. The Bot uses the Bubble chat or user's language. If neither is available, it checks the optional `APP_LOCALE` setting and then defaults to English. The Vue 3 and Vite WebApp uses the `JeeWeb.Language` value supplied by Bubble.

## Data and control

The Bot manages the Home Assistant connection and credentials. The WebApp reads eligible state board entities and automations labeled `PixelMug`, and saves mug settings and reminder subscriptions.

## Testing

### PixelMug automation reminders

1. Copy the [actionable notification blueprint](docs/blueprints/automation/pixelmug/actionable_notification.yaml) into `blueprints/automation/pixelmug/` inside your Home Assistant configuration directory, then use it to create an automation. You can also paste a complete configuration from the [automation examples](docs/automation/README.md) into the automation editor.
2. Add the `PixelMug` label to the automation entity in Home Assistant. The label is matched case-insensitively.
3. In the WebApp, enable the automation under **Reminders**. If multiple mugs are bound to the conversation, choose the receiving device. Select **Save configuration** to save the subscription and send the reminder and sound settings to PixelMug.
4. Install the current MPS version on your PixelMug and trigger the automation. The mug receives reminders for the active home. Switching homes clears reminders from the previous home.
   - A reminder without confirmation shows a countdown. Tap to dismiss it early.
   - A reminder that requires confirmation shows a bouncing arrow at the bottom of the display. Tap to run the confirmation branch in Home Assistant. Home Assistant handles the timeout.

See the [automation examples](docs/automation/README.md) for setup instructions and the event format for custom reminders.

## Mug settings and protocol

Studio injects `STUDIO_MPS_ID` and `STUDIO_MPS_VERSION`, which the WebApp uses to start the PixelMug app on the device bound to the current conversation. The WebApp loads saved settings from the Bot. Board entities, carousel mode, reminder subscriptions, reminder sound, and volume all use **Save configuration**. A pencil icon on the button marks unsaved changes. If the mug is offline, the Bot can save the configuration and deliver the latest version when the mug requests a sync.

The Bot stores board settings per home, and the mug cycles through entities for the active home. When you open a different home, the Bot sends its configuration in `HAD1|CFG` chunks. Once all chunks arrive, the mug writes the complete configuration and replies with `CFGACK`. The WebApp shows that the settings are synced after receiving this confirmation. The mug uses `SYNC` to report the applied version and `GET` to request the latest state of an individual entity. Live states (`STATE`), reminders (`NOTICE` and `NOTIFY`), and tap confirmations (`ACK`) use the device messaging channel.

[common/board-display.json](common/board-display.json) defines the supported entity types, attributes, formatting, and icon mappings. PixelMug reads icons from [board-icons.png](mpy/assets/board-icons.png) and displays them in the left 8 × 16 pixels of the state board.

See [Extend the PixelMug state board](docs/board-display.md) to customize entity rules, display text, or icons.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for third-party resources.
