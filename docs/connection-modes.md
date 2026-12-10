# HA Dashboard connection modes

| Mode | Where HA Dashboard runs | How it connects to your Home Assistant |
|---|---|---|
| Local network (LAN) | Your own deployment in PixelMug Studio or another environment | The Bot connects directly to Home Assistant on the same local network. You authorize the first connection on the Home Assistant sign-in page. |
| Official Relay | HA Dashboard hosted by PixelMug | PixelMug HA Connector runs on your Home Assistant OS host and connects out to the official Relay. The official Bot reaches your Home Assistant through that Relay. |

## Self-host on your local network

1. Deploy and run this project with PixelMug Studio on a computer on the same local network as Home Assistant. During initial authorization, your phone must be able to reach the WebApp and the Bot's temporary OAuth callback address on that computer.
2. In Bubble, send `/ha` in a private chat with your HA Dashboard Bot. Open the WebApp and choose **Discover on local network**. If discovery fails, select **Enter address manually** and enter an address that both your phone and the Bot can reach, such as `http://192.168.0.104`.
3. Select your home, open Home Assistant sign-in, and complete authorization. When you return to the connection details, select **Open dashboard** to start the PixelMug app and configure the board and reminders. The Bot saves the refresh token so you can open the saved home directly next time.

If authorization completes but you cannot return to the WebApp, check that your phone can reach the Bot computer's local IP address and temporary callback port. The Bot selects a callback address based on the Home Assistant subnet and the WebApp address.

### Deploy in your own environment

Use Node.js 22 or later. From the project root, run `npm ci`, `npm --prefix webapp ci`, and `npm run build`. Serve the resulting `webapp/dist/` over HTTP. Before running `npm run bot`, set `BOT_TOKEN`, a `STUDIO_WEBAPP_URL` that your phone can reach, and the corresponding `STUDIO_MPS_ID` and `STUDIO_MPS_VERSION` for the PixelMug app.

Studio injects these runtime settings when it runs the project. Set `PIXELMUG_DATA_DIR` to a persistent directory to retain authorized homes and board settings. You can omit the two Relay variables below when self-hosting for LAN access.

## Use the official Relay

You need the **officially hosted HA Dashboard Bot**, **Home Assistant OS** at home, and a **PixelMug invitation code**. The Connector opens an outbound connection from your home network, so your router does not need to forward ports for Home Assistant.

### 1. Redeem your Connector configuration

1. Ask the official PixelMug community for an invitation code.
2. In Bubble, send `/ha` in a private chat with the official HA Dashboard Bot. Open the WebApp and choose **Add home → Connect with Relay**. On your first visit, you can select the Relay option directly from the connection screen.
3. Enter the invitation code and select **Redeem**. On **Set up Connector**, select **Copy configuration** to get the Relay address and the Connector token for that home. The Connector uses its token to register with the official Relay. Home Assistant OS provides internal authorization through Supervisor, so you do not need to create a Home Assistant long-lived access token.

### 2. Install and configure Connector on Home Assistant OS

1. In Home Assistant, go to **Settings → Apps / Add-ons → App store**. Open the **Repositories** menu and add the [official PixelMug Connector repository](https://github.com/bubble-pixelmug/pixelmug-ha-connector).
2. Open **PixelMug HA Connector** and install it. Refresh the repository list if it does not appear. [Home Assistant app repository documentation](https://www.home-assistant.io/docs/apps-and-integrations/)
3. Open the Connector's **Configuration** tab and enter the values from the WebApp in the corresponding fields. If you edit the YAML, keep the other defaults and update the fields below.

| Field | Value |
|---|---|
| `server_url` | The complete `wss://` server address provided by the WebApp |
| `token` | The Connector token you received when redeeming the invitation code |
| `allow_insecure_ws` | Set to `false` to use an encrypted WebSocket connection |
| `enable_ha_websocket` | Keep set to `true` so HA Dashboard can read states and exchange reminder events |

Save the configuration and start the Connector. Check the add-on's **Logs** tab for registration status.

### 3. Check the connection

Return to **Set up Connector** in the WebApp and select **Check connection**. Once connected, select **Open dashboard**. If you chose **Continue later**, reopen the setup page from the saved Relay home.

## Environment variables for official deployments

`HA_RELAY_ORIGIN` and `HA_RELAY_ENROLLMENT_KEY` are reserved for official HA Dashboard Bot deployments. Developers self-hosting for LAN access can omit them. Official Relay users enter their invitation code in the WebApp and put the resulting token in the Connector configuration.

With both variables omitted, the Bot provides LAN access only. With both set, it provides both LAN and Relay access. If only one is set, the Bot reports an error at startup.
