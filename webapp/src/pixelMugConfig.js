import { BleAppClient } from "../../../jeejio-bubble/sdk/BleAppClient.js";

const APP_ID = "HaDashboard";
const APP_VERSION = "1.1.0";

export function defaultPixelMugSetting(entity) {
  return {
    entityId: entity.entityId,
    domain: entity.domain,
    enabled: false,
    displayName: String(entity.name || entity.entityId),
    notificationsEnabled: false,
    soundEnabled: false,
  };
}

export function normalizePixelMugSetting(entity, value = {}) {
  const enabled = Boolean(value.enabled);
  const notificationsEnabled = enabled && entity.domain !== "sensor" && Boolean(value.notificationsEnabled);
  return {
    entityId: entity.entityId,
    domain: entity.domain,
    enabled,
    displayName: cleanName(value.displayName, entity.name || entity.entityId),
    notificationsEnabled,
    soundEnabled: notificationsEnabled && Boolean(value.soundEnabled),
  };
}

export function pixelMugDeviceSetting(setting, source) {
  return {
    v: 1,
    source,
    entityId: setting.entityId,
    domain: setting.domain,
    enabled: setting.enabled ? 1 : 0,
    displayName: setting.displayName,
    notificationsEnabled: setting.notificationsEnabled ? 1 : 0,
    soundEnabled: setting.soundEnabled ? 1 : 0,
  };
}

export function pixelMugSettingFromDevice(entity, source, config) {
  const values = Array.isArray(config) ? config : [];
  const item = values.find((value) => (
    value?.source === source
    && (value.entity_id || value.entityId) === entity.entityId
  ));
  if (!item) return defaultPixelMugSetting(entity);
  return normalizePixelMugSetting(entity, {
    enabled: true,
    displayName: item.name ?? item.displayName,
    notificationsEnabled: item.notify ?? item.notificationsEnabled,
    soundEnabled: item.sound ?? item.soundEnabled,
  });
}

export class PixelMugConfigClient {
  constructor(webapp, device) {
    this.webapp = webapp;
    this.device = device;
    this.client = undefined;
  }

  async sync(setting, source) {
    if (!this.device) throw new Error("PixelMugS1 is not available.");
    const client = this.protocol();
    await client.ensureConnected(this.device, {
      connectingMessage: "Connecting to PixelMug...",
      connectTimeoutMillis: 20000,
      readyGraceMillis: 8000,
      sendTimeoutMillis: 12000,
    });
    const response = await client.send(this.device, {
      method: "haDashboardSetEntity",
      id: `ha_entity_${Date.now()}`,
      params: { value: pixelMugDeviceSetting(setting, source) },
    }, { priority: 1, timeoutMillis: 12000 });
    const payload = responsePayload(response);
    if (payload?.ok === false) throw new Error(payload.error || "PixelMug rejected the entity settings.");
    return payload;
  }

  async load(source, entityId) {
    if (!this.device) throw new Error("PixelMugS1 is not available.");
    const client = this.protocol();
    await client.ensureConnected(this.device, {
      connectingMessage: "Connecting to PixelMug...",
      connectTimeoutMillis: 20000,
      readyGraceMillis: 8000,
      sendTimeoutMillis: 12000,
    });
    const response = await client.send(this.device, {
      method: "haDashboardGetConfig",
      id: `ha_config_${Date.now()}`,
      params: { source, entityId },
    }, { priority: 1, timeoutMillis: 12000 });
    const payload = responsePayload(response);
    if (!payload || payload.ok === false || !("item" in payload)) {
      throw new Error(payload?.error || "PixelMug returned an invalid configuration.");
    }
    return payload.item;
  }

  protocol() {
    if (this.client) return this.client;
    if (!this.webapp?.ble) throw new Error("Bluetooth is unavailable in this WebApp.");
    this.client = new BleAppClient(this.webapp.ble, {
      appId: APP_ID,
      appVersion: APP_VERSION,
      timeoutMillis: 12000,
      connectTimeoutMillis: 20000,
      readyGraceMillis: 8000,
      retries: 1,
      heartbeatMillis: -1,
    });
    return this.client;
  }
}

function responsePayload(value) {
  const candidates = [value?.result?.result, value?.result?.message, value?.message, value?.result, value];
  return candidates.find((item) => item && typeof item === "object" && ("ok" in item || "config" in item));
}

function cleanName(value, fallback) {
  return (String(value || "").trim() || String(fallback || "Entity")).slice(0, 48);
}
