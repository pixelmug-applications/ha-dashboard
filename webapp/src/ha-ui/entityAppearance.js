const DOMAIN_FALLBACKS = {
  alarm_control_panel: "mdi:shield-home", automation: "mdi:robot", binary_sensor: "mdi:radiobox-blank",
  button: "mdi:button-pointer", calendar: "mdi:calendar", camera: "mdi:video", climate: "mdi:thermostat",
  counter: "mdi:counter", cover: "mdi:window-closed", device_tracker: "mdi:account", fan: "mdi:fan",
  humidifier: "mdi:air-humidifier", input_boolean: "mdi:toggle-switch", input_button: "mdi:button-pointer",
  input_datetime: "mdi:calendar-clock", input_number: "mdi:ray-vertex", input_select: "mdi:format-list-bulleted",
  input_text: "mdi:form-textbox", lawn_mower: "mdi:robot-mower", light: "mdi:lightbulb", lock: "mdi:lock",
  media_player: "mdi:speaker", number: "mdi:ray-vertex", person: "mdi:account", remote: "mdi:remote",
  scene: "mdi:palette", script: "mdi:script-text", select: "mdi:format-list-bulleted", sensor: "mdi:eye",
  siren: "mdi:bullhorn", sun: "mdi:white-balance-sunny", switch: "mdi:toggle-switch", text: "mdi:form-textbox",
  timer: "mdi:timer-outline", todo: "mdi:clipboard-list", update: "mdi:package-up", vacuum: "mdi:robot-vacuum",
  valve: "mdi:valve", water_heater: "mdi:water-boiler", weather: "mdi:weather-partly-cloudy",
};

const DEVICE_CLASS_ICONS = {
  battery: "mdi:battery", carbon_dioxide: "mdi:molecule-co2", carbon_monoxide: "mdi:molecule-co",
  current: "mdi:current-ac", door: "mdi:door-closed", energy: "mdi:lightning-bolt", gas: "mdi:meter-gas",
  humidity: "mdi:water-percent", illuminance: "mdi:brightness-5", moisture: "mdi:water",
  motion: "mdi:motion-sensor", occupancy: "mdi:home-account", opening: "mdi:square-outline",
  plug: "mdi:power-plug", power: "mdi:flash", presence: "mdi:account-check", pressure: "mdi:gauge",
  smoke: "mdi:smoke-detector", temperature: "mdi:thermometer", voltage: "mdi:sine-wave",
  water: "mdi:water", window: "mdi:window-closed",
};

export function resolveEntityIcon(snapshot, entity) {
  const resolved = snapshot.icons?.[entity.entityId];
  const registry = snapshot.registries?.entities?.find((item) => item.entity_id === entity.entityId);
  return normalizeIcon(resolved || registry?.icon || entity.attributes?.icon || stateIcon(entity) || DEVICE_CLASS_ICONS[entity.attributes?.device_class] || DOMAIN_FALLBACKS[entity.domain] || "mdi:bookmark");
}

export function resolveEntityAppearance(snapshot, entity) {
  const active = isEntityActive(entity);
  return {
    icon: resolveEntityIcon(snapshot, entity),
    active,
    unavailable: !entity.available,
    color: entityColor(entity, active),
  };
}

export function entitySecondaryInfo(entity, t, stateDisplay) {
  const state = stateDisplay(entity, t);
  const attributes = entity.attributes || {};
  if (entity.domain === "climate") {
    const mode = t(`state.${entity.state}`, entity.state);
    const temperature = attributes.current_temperature;
    return temperature == null ? mode : `${mode} · ${temperature}${attributes.temperature_unit || "°"}`;
  }
  if (["cover", "valve"].includes(entity.domain) && attributes.current_position != null) return `${state} · ${attributes.current_position}%`;
  if (entity.domain === "media_player" && attributes.media_title) return attributes.media_title;
  return state;
}

export function isEntityActive(entity) {
  if (!entity.available) return false;
  if (entity.domain === "lock") return entity.state !== "locked";
  if (entity.domain === "climate") return entity.state !== "off";
  if (entity.domain === "person" || entity.domain === "device_tracker") return entity.state === "home";
  return !["off", "closed", "idle", "standby", "docked", "unavailable", "unknown", null, undefined].includes(entity.state);
}

function stateIcon(entity) {
  const dc = entity.attributes?.device_class;
  const active = isEntityActive(entity);
  if (entity.domain === "sensor" && dc === "battery") {
    const value = Math.max(0, Math.min(100, Number(entity.state) || 0));
    const level = Math.round(value / 10) * 10;
    return level >= 100 ? "mdi:battery" : level <= 0 ? "mdi:battery-outline" : `mdi:battery-${level}`;
  }
  if (entity.domain === "binary_sensor" && dc) {
    const variants = { door: ["mdi:door-open", "mdi:door-closed"], window: ["mdi:window-open", "mdi:window-closed"], motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"], occupancy: ["mdi:home-account", "mdi:home-outline"], moisture: ["mdi:water-alert", "mdi:water-off"], smoke: ["mdi:smoke-detector-alert", "mdi:smoke-detector"] };
    return variants[dc]?.[active ? 0 : 1];
  }
  if (entity.domain === "cover") return entity.state === "open" ? "mdi:window-open" : "mdi:window-closed";
  if (entity.domain === "lock") return entity.state === "locked" ? "mdi:lock" : "mdi:lock-open-variant";
  if (entity.domain === "light") return entity.state === "on" ? "mdi:lightbulb-on" : "mdi:lightbulb";
  if (entity.domain === "fan") return entity.state === "on" ? "mdi:fan" : "mdi:fan-off";
  if (entity.domain === "climate") return ({ heat: "mdi:fire", cool: "mdi:snowflake", dry: "mdi:water-percent", fan_only: "mdi:fan", heat_cool: "mdi:sun-snowflake-variant", off: "mdi:thermostat-off" })[entity.state];
  if (entity.domain === "media_player") return entity.state === "playing" ? "mdi:cast-audio" : "mdi:speaker";
  if (entity.domain === "vacuum") return entity.state === "cleaning" ? "mdi:robot-vacuum" : "mdi:robot-vacuum-variant";
  if (entity.domain === "alarm_control_panel") return entity.state === "disarmed" ? "mdi:shield-off" : entity.state === "triggered" ? "mdi:shield-alert" : "mdi:shield-lock";
  return undefined;
}

function entityColor(entity, active) {
  if (!entity.available) return "var(--state-unavailable-color, #9e9e9e)";
  const dc = entity.attributes?.device_class;
  if (entity.domain === "light" && active && Array.isArray(entity.attributes?.rgb_color)) return `rgb(${entity.attributes.rgb_color.slice(0, 3).join(",")})`;
  if (entity.domain === "climate") return ({ heat: "#ff6d00", cooling: "#2196f3", cool: "#2196f3", heat_cool: "#ffb300", auto: "#00bcd4", dry: "#ffc107", fan_only: "#00bcd4" })[entity.attributes?.hvac_action] || ({ heat: "#ff6d00", cool: "#2196f3", heat_cool: "#ffb300", auto: "#00bcd4", dry: "#ffc107", fan_only: "#00bcd4" })[entity.state] || "#9e9e9e";
  if (entity.domain === "binary_sensor" && active) return ["smoke", "gas", "carbon_monoxide", "moisture"].includes(dc) ? "#f44336" : "#ffc107";
  if (entity.domain === "alarm_control_panel") return entity.state === "triggered" ? "#f44336" : entity.state === "disarmed" ? "#9e9e9e" : "#ff9800";
  if (entity.domain === "lock") return entity.state === "jammed" ? "#f44336" : entity.state === "locked" ? "#9e9e9e" : "#ffc107";
  if (entity.domain === "media_player" && active) return "#03a9f4";
  if (["vacuum", "lawn_mower"].includes(entity.domain) && active) return "#00bfa5";
  if (entity.domain === "update" && entity.state === "on") return "#03a9f4";
  if (entity.domain === "sensor") {
    if (dc === "battery" && Number(entity.state) <= 20) return "#f44336";
    if (["temperature", "humidity", "power", "energy", "carbon_dioxide"].includes(dc)) return "#4b86b4";
  }
  return active ? "var(--state-active-color, #ffc107)" : "var(--state-inactive-color, #9e9e9e)";
}

function normalizeIcon(icon) {
  return typeof icon === "string" && /^mdi:[a-z0-9-]+$/.test(icon) ? icon : "mdi:bookmark";
}
