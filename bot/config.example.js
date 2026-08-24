export default {
  // Published PixelMug MPS application identifier and version.
  mpsID: "YOUR_MPS_ID",
  mpsVersion: "0.1.0",
  bubble: {
    token: "YOUR_BUBBLE_BOT_TOKEN",
    apiBaseUrl: "https://api.devjeejio.com:5443/im/",
  },
  hass: {
    baseUrl: "http://homeassistant.local:8123/",
    token: "YOUR_HOME_ASSISTANT_TOKEN",
  },
  hassExtern: {
    baseUrl: "ws://YOUR_EXTERNAL_HASS_BRIDGE",
    token: "YOUR_EXTERNAL_HASS_TOKEN",
  },
  webapp: {
    host: "192.168.1.10",
    port: 8791,
    allowControl: true,
    allowedUsers: [],
  },
};
