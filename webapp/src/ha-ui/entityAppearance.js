import { buttonRelativeTime } from "./buttonPresentation.js";
import { eventRelativeTime } from "./eventPresentation.js";
import { formatDateValue } from "./datePresentation.js";
import { dateTimeRelativeValue } from "./dateTimePresentation.js";
import { imageRelativeTime } from "./imagePresentation.js";
import { formatTimeValue } from "./timePresentation.js";
import { weatherColor, weatherIcon } from "./weatherPresentation.js";
import { binarySensorActive, binarySensorColor, binarySensorState } from "./binarySensorPresentation.js";
import { alarmColor, alarmIcon, alarmStateLabel } from "./alarmPresentation.js";
import { deviceTrackerActive, deviceTrackerColor, deviceTrackerIcon, deviceTrackerState } from "./deviceTrackerPresentation.js";
import { relativeTime } from "../presentation.js";

const DOMAIN_FALLBACKS = {
  alarm_control_panel: "mdi:shield-home", automation: "mdi:robot", binary_sensor: "mdi:radiobox-blank",
  button: "mdi:gesture-tap-button", calendar: "mdi:calendar", camera: "mdi:video", climate: "mdi:thermostat",
  counter: "mdi:counter", cover: "mdi:window-closed", date: "mdi:calendar", datetime: "mdi:calendar-clock", device_tracker: "mdi:account", event: "mdi:eye-check-outline", fan: "mdi:fan",
  humidifier: "mdi:air-humidifier", input_boolean: "mdi:toggle-switch", input_button: "mdi:gesture-tap-button",
  geo_location: "mdi:map-marker", image: "mdi:image", input_datetime: "mdi:calendar-clock", input_number: "mdi:ray-vertex", input_select: "mdi:format-list-bulleted",
  input_text: "mdi:form-textbox", lawn_mower: "mdi:robot-mower", light: "mdi:lightbulb", lock: "mdi:lock",
  media_player: "mdi:speaker", number: "mdi:ray-vertex", person: "mdi:account", remote: "mdi:remote",
  scene: "mdi:palette", schedule: "mdi:calendar-clock", script: "mdi:script-text", select: "mdi:format-list-bulleted", sensor: "mdi:eye",
  siren: "mdi:bullhorn", sun: "mdi:white-balance-sunny", switch: "mdi:toggle-switch", text: "mdi:form-textbox", time: "mdi:clock",
  timer: "mdi:timer-outline", todo: "mdi:clipboard-list", vacuum: "mdi:robot-vacuum", zone: "mdi:map-marker-radius",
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

export function entitySecondaryInfo(entity, t, stateDisplay, resolvedComponent) {
  const component = resolvedComponent || entity.presentation?.component || entity.domain;
  if (component === "todo") return String(capability(entity, "items")?.incomplete ?? entity.state ?? 0);
  const state = stateDisplay(entity, t);
  if (component === "button") return buttonRelativeTime(entity, t);
  if (component === "event") return eventRelativeTime(entity, t);
  if (component === "scene") return relativeTime(capability(entity, "action")?.lastTriggered || entity.state || entity.lastUpdated, t);
  if (component === "date") return formatDateValue(capability(entity, "value")?.value ?? entity.state);
  if (component === "datetime") return dateTimeRelativeValue(capability(entity, "value")?.value ?? entity.state);
  if (component === "text") return String(capability(entity, "value")?.value ?? entity.state ?? "");
  if (component === "select") return String(capability(entity, "selection")?.value ?? entity.state ?? "");
  if (component === "image") return imageRelativeTime(entity, t);
  if (component === "camera") return relativeTime(entity.lastUpdated, t);
  if (component === "time") return formatTimeValue(capability(entity, "value")?.value ?? entity.state);
  if (component === "binary_sensor") return binarySensorState(entity, t);
  if (component === "device_tracker") return deviceTrackerState(entity, t);
  if (component === "zone") return String(capability(entity, "zone")?.persons ?? entity.state ?? 0);
  if (component === "alarm_control_panel") return alarmStateLabel(entity, t);
  if (component === "media_player") return t?.(`state.${entity.state}`, entity.state) || entity.state;
  if (component === "weather") {
    const condition = capability(entity, "weather")?.condition || entity.state;
    return t?.(`state.${condition}`, condition) || condition;
  }
  if (component === "humidifier") {
    const humidity = capability(entity, "humidity")?.current;
    return humidity == null ? state : `${state} · ${humidity}%`;
  }
  const targetTemperature = capability(entity, "targetTemperature");
  if (targetTemperature) {
    if (component === "water_heater") {
      const operation = capability(entity, "operationMode")?.value || entity.state;
      if (operation === "eco") return t?.("option.eco", "Eco") || "Eco";
      if (operation === "boost") return t?.("option.boost", "boost") || "boost";
      return t?.(`state.${operation}`, operation) || operation;
    }
    const mode = t(`state.${capability(entity, "hvacMode")?.value || entity.state}`, entity.state);
    const temperature = targetTemperature.current ?? entity.attributes?.current_temperature;
    return temperature == null ? mode : `${mode} · ${temperature}${entity.attributes?.temperature_unit || "°"}`;
  }
  const position = capability(entity, "position");
  if (position?.value != null) {
    const semanticState = t?.(`state.${entity.state}`, entity.state) || entity.state;
    if (component === "valve" && entity.state === "closed") return semanticState;
    return `${semanticState} · ${position.value}%`;
  }
  const percentage = capability(entity, "percentage");
  if (component === "fan" && percentage?.value != null) {
    return entity.state === "off" || Number(percentage.value) === 0
      ? t?.("state.off", "Off") || "Off"
      : `${percentage.value}%`;
  }
  const media = capability(entity, "media");
  if (media?.title) return media.title;
  return state;
}

export function isEntityActive(entity) {
  if (!entity.available) return false;
  const component = entity.presentation?.component || entity.domain;
  if (component === "button") return false;
  if (component === "event") return false;
  if (component === "scene") return false;
  if (component === "geo_location") return false;
  if (component === "device_tracker") return deviceTrackerActive(entity);
  if (component === "zone") return false;
  if (["date", "datetime", "text", "select", "image", "camera", "time", "todo"].includes(component)) return false;
  if (component === "timer") return entity.state === "active";
  if (component === "vacuum") return ["cleaning", "returning"].includes(entity.state);
  const power = capability(entity, "power");
  if (power) return Boolean(power.value);
  const lock = capability(entity, "lock");
  if (lock) return !lock.locked;
  const location = capability(entity, "location");
  if (location) return location.value === "home";
  const binaryState = capability(entity, "binaryState");
  if (binaryState) return binarySensorActive(entity);
  return !["off", "closed", "idle", "standby", "docked", "unavailable", "unknown", null, undefined].includes(entity.state);
}

function stateIcon(entity) {
  const dc = entity.attributes?.device_class;
  const active = isEntityActive(entity);
  const component = entity.presentation?.component || entity.domain;
  if (component === "date") return "mdi:calendar";
  if (component === "datetime") return "mdi:calendar-clock";
  if (component === "time") return "mdi:clock";
  if (component === "timer") return "mdi:timer";
  if (component === "schedule") return "mdi:calendar-clock";
  if (component === "device_tracker") return deviceTrackerIcon(entity);
  if (component === "sensor" && dc === "battery") {
    const value = Math.max(0, Math.min(100, Number(entity.state) || 0));
    const level = Math.round(value / 10) * 10;
    return level >= 100 ? "mdi:battery" : level <= 0 ? "mdi:battery-outline" : `mdi:battery-${level}`;
  }
  if (component === "binary_sensor" && dc) {
    const variants = { door: ["mdi:door-open", "mdi:door-closed"], window: ["mdi:window-open", "mdi:window-closed"], motion: ["mdi:motion-sensor", "mdi:motion-sensor-off"], occupancy: ["mdi:home-account", "mdi:home-outline"], moisture: ["mdi:water-alert", "mdi:water-off"], smoke: ["mdi:smoke-detector-alert", "mdi:smoke-detector"] };
    return variants[dc]?.[active ? 0 : 1];
  }
  if (component === "cover") return entity.state === "open" ? "mdi:window-open" : "mdi:window-closed";
  if (component === "lock") return ["locked", "locking"].includes(entity.state) ? "mdi:lock" : "mdi:lock-open-variant";
  if (component === "light") return entity.state === "on" ? "mdi:lightbulb-on" : "mdi:lightbulb";
  if (component === "fan") return entity.state === "on" ? "mdi:fan" : "mdi:fan-off";
  if (component === "humidifier") return entity.state === "on" ? "mdi:air-humidifier" : "mdi:air-humidifier-off";
  if (component === "water_heater") return (capability(entity, "operationMode")?.value || entity.state) === "off" ? "mdi:water-boiler-off" : "mdi:water-boiler";
  if (component === "climate") return entity.state === "off" ? "mdi:hvac-off" : "mdi:thermostat";
  if (component === "weather") return weatherIcon(entity.state);
  if (component === "media_player") return entity.state === "playing" ? "mdi:cast-audio" : "mdi:speaker";
  if (component === "vacuum") return "mdi:robot-vacuum";
  if (component === "valve") return entity.state === "closed" ? "mdi:valve-closed" : "mdi:valve-open";
  if (component === "alarm_control_panel") return alarmIcon(entity.state);
  if (component === "automation") return active ? "mdi:robot" : "mdi:robot-off";
  return undefined;
}

function entityColor(entity, active) {
  if (!entity.available) return "var(--state-unavailable-color, #9e9e9e)";
  const dc = entity.attributes?.device_class;
  const component = entity.presentation?.component || entity.domain;
  if (component === "button") return "#4b86b4";
  if (component === "event") return "#4b86b4";
  if (component === "scene") return "#4b86b4";
  if (component === "geo_location") return "#4b86b4";
  if (component === "device_tracker") return deviceTrackerColor(entity);
  if (component === "zone") return "#4b86b4";
  if (["date", "datetime", "text", "select", "image", "camera", "time", "todo"].includes(component)) return "#4b86b4";
  const rgb = capability(entity, "color")?.value;
  if (component === "light" && active && Array.isArray(rgb) && rgb.length >= 3) return `rgb(${rgb.slice(0, 3).join(",")})`;
  if (component === "climate") return ({ heat: "#ff6d00", cool: "#2196f3", heat_cool: "#4caf50", auto: "#4caf50", dry: "#ffc107", fan_only: "#00bcd4" })[entity.state] || "#9e9e9e";
  if (component === "weather") return weatherColor(entity.state);
  if (component === "binary_sensor") return binarySensorColor(entity);
  if (component === "alarm_control_panel") return alarmColor(entity.state);
  if (component === "lock") return entity.state === "jammed" ? "#ff453a" : ["locked", "locking"].includes(entity.state) ? "#4caf50" : "#ff453a";
  if (component === "media_player" && active) return "#03a9f4";
  if (component === "siren") return active ? "#f44336" : "var(--state-inactive-color, #9e9e9e)";
  if (component === "fan" && active) return "#00bcd4";
  if (component === "humidifier") return active ? "#2196f3" : "var(--state-inactive-color, #9e9e9e)";
  if (component === "water_heater") {
    const mode = capability(entity, "operationMode")?.value || entity.state;
    return mode === "eco" ? "#4caf50" : mode === "boost" ? "#ffc107" : "var(--state-inactive-color, #9e9e9e)";
  }
  if (component === "cover" && active) return "#9061c2";
  if (component === "valve" && active) return "#2196f3";
  if (["vacuum", "lawn_mower"].includes(component) && active) return "#00bfa5";
  if (component === "sensor") {
    if (dc === "battery" && Number(entity.state) <= 20) return "#f44336";
    if (["temperature", "humidity", "power", "energy", "carbon_dioxide"].includes(dc)) return "#4b86b4";
  }
  return active ? "var(--state-active-color, #ffc107)" : "var(--state-inactive-color, #9e9e9e)";
}

function capability(entity, name) {
  const value = entity.capabilities?.[name];
  return value?.supported === false ? undefined : value;
}

function normalizeIcon(icon) {
  return typeof icon === "string" && /^mdi:[a-z0-9-]+$/.test(icon) ? icon : "mdi:bookmark";
}
