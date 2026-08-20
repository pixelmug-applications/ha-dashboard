import test from "node:test";
import assert from "node:assert/strict";
import { HAIconResolver } from "../bot/ha-icon-resolver.js";
import { entitySecondaryInfo, resolveEntityAppearance, resolveEntityIcon } from "../webapp/src/ha-ui/entityAppearance.js";
import { alarmNeedsCode, alarmStateLabel } from "../webapp/src/ha-ui/alarmPresentation.js";
import { formatSensorValue } from "../webapp/src/ha-ui/sensorPresentation.js";

test("HA icon resolver honors registry override before translated icons", async () => {
  const bridge = fakeBridge({ icon: "mdi:coffee" });
  const result = await new HAIconResolver(bridge).resolveMany(["sensor.example"]);
  assert.equal(result.icons["sensor.example"], "mdi:coffee");
});

test("HA icon resolver uses component state and device class definitions", async () => {
  const bridge = fakeBridge();
  bridge.client.request = async () => ({ resources: { sensor: { temperature: { state: { "22": "mdi:sun-thermometer" }, default: "mdi:thermometer" } } } });
  const result = await new HAIconResolver(bridge).resolveMany(["sensor.example"]);
  assert.equal(result.icons["sensor.example"], "mdi:sun-thermometer");
});

test("web appearance falls back by device class and colors state", () => {
  const entity = { entityId: "binary_sensor.motion", domain: "binary_sensor", state: "on", available: true, attributes: { device_class: "motion" } };
  const snapshot = { icons: {}, registries: { entities: [] } };
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:motion-sensor");
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#ffc107");
});

test("binary sensor contract values use device-class state and active styling", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "binary_sensor.window", domain: "binary_sensor", state: "on", available: true, attributes: { device_class: "window" }, capabilities: { binaryState: { supported: true, value: true, deviceClass: "window" } } };
  const t = (key, fallback) => ({ "binarySensor.open": "Open" })[key] || fallback;
  assert.equal(entitySecondaryInfo(entity, t, () => "On", "binary_sensor"), "Open");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, true);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#ffc107");
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:window-open");
});

test("alarm presentation uses HA states and only requests configured codes", () => {
  const t = (key, fallback) => ({ "alarm.stateArmedHome": "Armed home" })[key] || fallback;
  const entity = { entityId: "alarm_control_panel.home", domain: "alarm_control_panel", state: "armed_home", available: true, attributes: {}, capabilities: { alarm: { supported: true, value: "armed_home", codeFormat: null, codeArmRequired: false } } };
  assert.equal(alarmStateLabel(entity, t), "Armed home");
  assert.equal(alarmNeedsCode(entity, "disarm"), false);
  assert.equal(resolveEntityAppearance({ icons: {}, registries: { entities: [] } }, entity).color, "#4caf50");
  assert.equal(resolveEntityIcon({ icons: {}, registries: { entities: [] } }, entity), "mdi:shield-home");
  entity.capabilities.alarm.codeFormat = "number";
  assert.equal(alarmNeedsCode(entity, "disarm"), true);
  assert.equal(alarmNeedsCode(entity, "armAway"), false);
  entity.capabilities.alarm.codeArmRequired = true;
  assert.equal(alarmNeedsCode(entity, "armAway"), true);
  entity.capabilities.alarm.codeFormat = null;
  assert.equal(alarmNeedsCode(entity, "armHome"), true);
});

test("web appearance presents battery level and alarm state", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const battery = { entityId: "sensor.battery", domain: "sensor", state: "18", available: true, attributes: { device_class: "battery" } };
  const alarm = { entityId: "alarm_control_panel.home", domain: "alarm_control_panel", state: "triggered", available: true, attributes: {} };
  assert.equal(resolveEntityIcon(snapshot, battery), "mdi:battery-20");
  assert.equal(resolveEntityAppearance(snapshot, alarm).color, "#f44336");
});

test("cover presentation uses HA-style state, position and active color", () => {
  const cover = { entityId: "cover.shade", domain: "cover", state: "open", available: true, attributes: {}, capabilities: { position: { supported: true, value: 65 } } };
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.open": "Open" })[key] || fallback;
  assert.equal(entitySecondaryInfo(cover, t, () => "65%"), "Open · 65%");
  assert.equal(resolveEntityAppearance(snapshot, cover).color, "#9061c2");
});

test("lock presentation uses green when locked and red when unlocked", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const base = { entityId: "lock.front_door", domain: "lock", available: true, attributes: {} };
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "locked" }).color, "#4caf50");
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "unlocked" }).color, "#ff453a");
  assert.equal(resolveEntityIcon(snapshot, { ...base, state: "locked" }), "mdi:lock");
  assert.equal(resolveEntityIcon(snapshot, { ...base, state: "unlocked" }), "mdi:lock-open-variant");
});

test("valve presentation follows HA open and closed appearance", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.open": "Open", "state.closed": "Closed" })[key] || fallback;
  const open = { entityId: "valve.garden", domain: "valve", state: "open", available: true, attributes: {}, capabilities: { position: { supported: true, value: 70 } } };
  const closed = { ...open, state: "closed", capabilities: { position: { supported: true, value: 0 } } };
  assert.equal(resolveEntityIcon(snapshot, open), "mdi:valve-open");
  assert.equal(resolveEntityIcon(snapshot, closed), "mdi:valve-closed");
  assert.equal(resolveEntityAppearance(snapshot, open).color, "#2196f3");
  assert.equal(entitySecondaryInfo(open, t, () => "70%"), "Open · 70%");
  assert.equal(entitySecondaryInfo(closed, t, () => "0%"), "Closed");
});

test("vacuum presentation only highlights active movement states", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const base = { entityId: "vacuum.demo", domain: "vacuum", available: true, attributes: {} };
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "cleaning" }).active, true);
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "returning" }).active, true);
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "paused" }).active, false);
  assert.equal(resolveEntityAppearance(snapshot, { ...base, state: "idle" }).active, false);
  assert.equal(resolveEntityIcon(snapshot, { ...base, state: "paused" }), "mdi:robot-vacuum");
});

test("fan presentation uses percentage, off state and HA cyan active color", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.off": "Off" })[key] || fallback;
  const on = { entityId: "fan.ceiling", domain: "fan", state: "on", available: true, attributes: {}, capabilities: { power: { supported: true, value: true }, percentage: { supported: true, value: 40 } } };
  const off = { ...on, state: "off", capabilities: { power: { supported: true, value: false }, percentage: { supported: true, value: 0 } } };
  assert.equal(entitySecondaryInfo(on, t, () => "40%"), "40%");
  assert.equal(entitySecondaryInfo(off, t, () => "0%"), "Off");
  assert.equal(resolveEntityAppearance(snapshot, on).color, "#00bcd4");
  assert.equal(resolveEntityIcon(snapshot, off), "mdi:fan-off");
});

test("water heater presentation follows Eco, boost and Off modes", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "option.eco": "Eco", "option.boost": "boost", "state.off": "Off" })[key] || fallback;
  const base = {
    entityId: "water_heater.demo",
    domain: "water_heater",
    available: true,
    attributes: { temperature_unit: "°C" },
    capabilities: {
      power: { supported: true, value: true },
      targetTemperature: { supported: true, value: 57, current: 46 },
      operationMode: { supported: true, value: "eco", options: ["eco", "off", "boost"] },
    },
  };
  const boost = { ...base, capabilities: { ...base.capabilities, operationMode: { ...base.capabilities.operationMode, value: "boost" } } };
  const off = { ...base, capabilities: { ...base.capabilities, power: { supported: true, value: false }, operationMode: { ...base.capabilities.operationMode, value: "off" } } };
  assert.equal(entitySecondaryInfo(base, t, () => "eco"), "Eco");
  assert.equal(entitySecondaryInfo(boost, t, () => "boost"), "boost");
  assert.equal(entitySecondaryInfo(off, t, () => "off"), "Off");
  assert.equal(resolveEntityAppearance(snapshot, base).color, "#4caf50");
  assert.equal(resolveEntityAppearance(snapshot, boost).color, "#ffc107");
  assert.equal(resolveEntityIcon(snapshot, off), "mdi:water-boiler-off");
});

test("humidifier presentation uses current humidity and HA blue active state", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.on": "On", "state.off": "Off" })[key] || fallback;
  const on = {
    entityId: "humidifier.demo",
    domain: "humidifier",
    state: "on",
    available: true,
    attributes: {},
    capabilities: {
      power: { supported: true, value: true },
      humidity: { supported: true, value: 56, current: 42, min: 30, max: 80, step: 1 },
      mode: { supported: true, value: "eco", options: ["normal", "eco"] },
    },
  };
  const off = { ...on, state: "off", capabilities: { ...on.capabilities, power: { supported: true, value: false } } };
  assert.equal(entitySecondaryInfo(on, t, () => "On"), "On · 42%");
  assert.equal(entitySecondaryInfo(off, t, () => "Off"), "Off · 42%");
  assert.equal(resolveEntityAppearance(snapshot, on).color, "#2196f3");
  assert.equal(resolveEntityIcon(snapshot, on), "mdi:air-humidifier");
  assert.equal(resolveEntityIcon(snapshot, off), "mdi:air-humidifier-off");
});

test("climate presentation uses HVAC mode color and current temperature", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.heat": "Heat", "state.cool": "Cool", "state.off": "Off" })[key] || fallback;
  const base = {
    entityId: "climate.thermostat",
    domain: "climate",
    available: true,
    attributes: { current_temperature: 21.5, temperature_unit: "°C", hvac_action: "heating" },
    capabilities: { targetTemperature: { supported: true, value: 23, current: 21.5 }, hvacMode: { supported: true, value: "heat", options: ["heat", "cool", "off"] } },
  };
  const heat = { ...base, state: "heat" };
  const cool = { ...base, state: "cool", capabilities: { ...base.capabilities, hvacMode: { ...base.capabilities.hvacMode, value: "cool" } } };
  const off = { ...base, state: "off", capabilities: { ...base.capabilities, hvacMode: { ...base.capabilities.hvacMode, value: "off" } } };
  assert.equal(entitySecondaryInfo(heat, t, () => "Heat"), "Heat · 21.5°C");
  assert.equal(resolveEntityAppearance(snapshot, heat).color, "#ff6d00");
  assert.equal(resolveEntityAppearance(snapshot, cool).color, "#2196f3");
  assert.equal(resolveEntityIcon(snapshot, heat), "mdi:thermostat");
  assert.equal(resolveEntityIcon(snapshot, off), "mdi:hvac-off");
});

test("weather presentation follows the HA condition icon and color", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "weather.home", domain: "weather", state: "partlycloudy", available: true, attributes: {}, capabilities: { weather: { supported: true, condition: "partlycloudy", temperature: 23, temperatureUnit: "°C" } } };
  const t = (key, fallback) => ({ "state.partlycloudy": "Partly cloudy" })[key] || fallback;
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:weather-partly-cloudy");
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#fbc02d");
  assert.equal(entitySecondaryInfo(entity, t, () => "23°C"), "Partly cloudy");
});

test("media player card shows playback state instead of the track title", () => {
  const entity = { entityId: "media_player.console", state: "paused", available: true, attributes: {}, capabilities: { media: { supported: true, title: "Fixture Track", artist: "Bubble" } } };
  const t = (key, fallback) => key === "state.paused" ? "Paused" : fallback;
  assert.equal(entitySecondaryInfo(entity, t, () => "Fixture Track", "media_player"), "Paused");
});

test("button presentation is stateless, blue and shows last pressed time", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const now = new Date();
  const entity = { entityId: "button.action", domain: "button", state: new Date(now.getTime() - 4000).toISOString(), available: true, attributes: {}, capabilities: {} };
  const t = (key, params) => key === "button.secondsAgo" ? `${params.count} seconds ago` : key;
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:gesture-tap-button");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#4b86b4");
  assert.match(entitySecondaryInfo(entity, t, () => entity.state), /^4 seconds ago$|^3 seconds ago$/);
});

test("event presentation is stateless, blue and shows last occurrence time", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const now = new Date();
  const entity = { entityId: "event.button", domain: "event", state: new Date(now.getTime() - 3600000).toISOString(), available: true, attributes: { event_type: "pressed" }, capabilities: { event: { supported: true, value: "pressed" } } };
  const t = (key) => key === "event.hourAgo" ? "1 hour ago" : key;
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:eye-check-outline");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#4b86b4");
  assert.equal(entitySecondaryInfo(entity, t, () => entity.state), "1 hour ago");
});

test("camera presentation is a stateless snapshot tile", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "camera.driveway", domain: "camera", state: "streaming", lastUpdated: new Date().toISOString(), available: true, attributes: {}, capabilities: { snapshot: { supported: true } } };
  const t = (key) => key === "detail.justNow" ? "Updated just now" : key;
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:video");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#4b86b4");
  assert.equal(entitySecondaryInfo(entity, t, () => entity.state), "Updated just now");
});

test("calendar presentation uses its on or off state without exposing an action", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "calendar.fixture", domain: "calendar", state: "off", available: true, attributes: {}, capabilities: { event: { supported: true, active: false } } };
  const t = (key, fallback) => key === "state.off" ? "Off" : fallback;
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:calendar");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(entitySecondaryInfo(entity, t, () => "Off"), "Off");
});

test("geo location presentation is a read-only blue distance marker", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "geo_location.weather_event", domain: "geo_location", state: "2.5", available: true, attributes: { unit_of_measurement: "km" }, capabilities: { location: { supported: true, distance: 2.5, unit: "km" } } };
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:map-marker");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#4b86b4");
  assert.equal(formatSensorValue(entity, "en-US"), "2.5 km");
});

test("device tracker presentation follows HA source icons, states and colors", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const t = (key, fallback) => ({ "state.home": "Home", "state.not_home": "Away" })[key] || fallback;
  const routerHome = { entityId: "device_tracker.phone", domain: "device_tracker", state: "home", available: true, attributes: { source_type: "router" }, capabilities: { location: { supported: true, value: "home", sourceType: "router" } } };
  const routerAway = { ...routerHome, state: "not_home", capabilities: { location: { supported: true, value: "not_home", sourceType: "router" } } };
  const bluetoothHome = { ...routerHome, attributes: { source_type: "bluetooth_le" }, capabilities: { location: { supported: true, value: "home", sourceType: "bluetooth_le" } } };
  const zone = { ...routerHome, state: "Office", attributes: { source_type: "gps" }, capabilities: { location: { supported: true, value: "Office", sourceType: "gps" } } };

  assert.equal(entitySecondaryInfo(routerHome, t, () => "home"), "Home");
  assert.equal(resolveEntityIcon(snapshot, routerHome), "mdi:lan-connect");
  assert.equal(resolveEntityAppearance(snapshot, routerHome).active, true);
  assert.equal(resolveEntityAppearance(snapshot, routerHome).color, "#4caf50");
  assert.equal(entitySecondaryInfo(routerAway, t, () => "not_home"), "Away");
  assert.equal(resolveEntityIcon(snapshot, routerAway), "mdi:lan-disconnect");
  assert.equal(resolveEntityAppearance(snapshot, routerAway).active, false);
  assert.equal(resolveEntityIcon(snapshot, bluetoothHome), "mdi:bluetooth-connect");
  assert.equal(entitySecondaryInfo(zone, t, () => "Office"), "Office");
  assert.equal(resolveEntityIcon(snapshot, zone), "mdi:account");
  assert.equal(resolveEntityAppearance(snapshot, zone).active, true);
});

test("zone presentation is a read-only people count with the HA zone icon", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const entity = { entityId: "zone.home", domain: "zone", state: "2", available: true, attributes: { latitude: 31.2, longitude: 121.5, radius: 100 }, capabilities: { zone: { supported: true, persons: 2, radius: 100, passive: false } } };
  assert.equal(resolveEntityIcon(snapshot, entity), "mdi:map-marker-radius");
  assert.equal(resolveEntityAppearance(snapshot, entity).active, false);
  assert.equal(resolveEntityAppearance(snapshot, entity).color, "#4b86b4");
  assert.equal(entitySecondaryInfo(entity, (_key, fallback) => fallback, () => "state.2"), "2");
});

function fakeBridge(registry = {}) {
  const entity = { entityId: "sensor.example", domain: "sensor", state: "22", available: true, attributes: { device_class: "temperature" } };
  return {
    model: { snapshotRegistries: () => ({ entities: [{ entity_id: entity.entityId, ...registry }] }) },
    entities: { get: (id) => id === entity.entityId ? entity : undefined },
    client: { request: async () => ({ resources: {} }) },
  };
}
