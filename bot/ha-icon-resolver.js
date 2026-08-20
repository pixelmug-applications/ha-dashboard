const FALLBACK_ICONS = {
  alarm_control_panel: "mdi:shield-home",
  automation: "mdi:robot",
  binary_sensor: "mdi:radiobox-blank",
  button: "mdi:gesture-tap-button",
  calendar: "mdi:calendar",
  camera: "mdi:video",
  climate: "mdi:thermostat",
  counter: "mdi:counter",
  cover: "mdi:window-closed",
  date: "mdi:calendar",
  datetime: "mdi:calendar-clock",
  device_tracker: "mdi:account",
  event: "mdi:eye-check-outline",
  fan: "mdi:fan",
  humidifier: "mdi:air-humidifier",
  image: "mdi:image",
  input_boolean: "mdi:toggle-switch",
  input_button: "mdi:gesture-tap-button",
  input_datetime: "mdi:calendar-clock",
  input_number: "mdi:ray-vertex",
  input_select: "mdi:format-list-bulleted",
  input_text: "mdi:form-textbox",
  lawn_mower: "mdi:robot-mower",
  light: "mdi:lightbulb",
  lock: "mdi:lock",
  media_player: "mdi:speaker",
  number: "mdi:ray-vertex",
  person: "mdi:account",
  remote: "mdi:remote",
  scene: "mdi:palette",
  script: "mdi:script-text",
  select: "mdi:format-list-bulleted",
  sensor: "mdi:eye",
  siren: "mdi:bullhorn",
  sun: "mdi:white-balance-sunny",
  switch: "mdi:toggle-switch",
  text: "mdi:form-textbox",
  time: "mdi:clock",
  timer: "mdi:timer-outline",
  todo: "mdi:clipboard-list",
  vacuum: "mdi:robot-vacuum",
  valve: "mdi:valve",
  water_heater: "mdi:water-boiler",
  weather: "mdi:weather-partly-cloudy",
};

export class HAIconResolver {
  constructor(bridge) {
    this.bridge = bridge;
    this.componentIcons = undefined;
    this.platformIcons = new Map();
  }

  async resolveMany(entityIds) {
    const uniqueIds = [...new Set(entityIds.filter((id) => typeof id === "string"))];
    const entries = new Map(this.bridge.model.snapshotRegistries().entities.map((entry) => [entry.entity_id, entry]));
    const componentIcons = await this.getComponentIcons();
    const result = {};
    await Promise.all(uniqueIds.map(async (entityId) => {
      const entity = this.bridge.entities.get(entityId);
      if (!entity) return;
      const entry = entries.get(entityId) || {};
      result[entityId] = await this.resolve(entity, entry, componentIcons);
    }));
    return { icons: result };
  }

  async resolve(entity, entry, componentIcons) {
    const explicit = entry.icon || entity.attributes?.icon;
    if (explicit) return explicit;
    const domain = entity.domain;
    const state = entity.state;
    const translationKey = entry.translation_key;
    if (entry.platform && translationKey) {
      const platformIcons = await this.getPlatformIcons(entry.platform);
      const icon = translatedIcon(platformIcons?.[domain]?.[translationKey], state);
      if (icon) return icon;
    }
    const special = specialStateIcon(entity);
    if (special) return special;
    const deviceClass = entity.attributes?.device_class;
    const icon = translatedIcon(componentIcons?.[domain]?.[deviceClass] || componentIcons?.[domain]?._, state);
    return icon || FALLBACK_ICONS[domain] || "mdi:bookmark";
  }

  async getComponentIcons() {
    if (!this.componentIcons) {
      this.componentIcons = this.bridge.client.request("frontend/get_icons", { category: "entity_component" })
        .then((response) => response?.resources || {})
        .catch(() => ({}));
    }
    return this.componentIcons;
  }

  async getPlatformIcons(platform) {
    if (!this.platformIcons.has(platform)) {
      this.platformIcons.set(platform, this.bridge.client.request("frontend/get_icons", { category: "entity", integration: platform })
        .then((response) => response?.resources?.[platform] || {})
        .catch(() => ({})));
    }
    return this.platformIcons.get(platform);
  }
}

function translatedIcon(definition, state) {
  if (!definition) return undefined;
  if (definition.state?.[state]) return definition.state[state];
  if (definition.range && Number.isFinite(Number(state))) {
    const value = Number(state);
    const threshold = Object.keys(definition.range).map(Number).filter(Number.isFinite).sort((a, b) => a - b).filter((item) => item <= value).at(-1);
    if (threshold != null) return definition.range[String(threshold)];
  }
  return definition.default;
}

function specialStateIcon(entity) {
  if (entity.domain === "sun") return entity.state === "above_horizon" ? "mdi:white-balance-sunny" : "mdi:weather-night";
  if (entity.domain === "device_tracker") return entity.state === "home" ? "mdi:account" : "mdi:account-arrow-right";
  return undefined;
}
