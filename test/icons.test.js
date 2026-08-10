import test from "node:test";
import assert from "node:assert/strict";
import { HAIconResolver } from "../bot/ha-icon-resolver.js";
import { resolveEntityAppearance, resolveEntityIcon } from "../webapp/src/ha-ui/entityAppearance.js";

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

test("web appearance presents battery level and alarm state", () => {
  const snapshot = { icons: {}, registries: { entities: [] } };
  const battery = { entityId: "sensor.battery", domain: "sensor", state: "18", available: true, attributes: { device_class: "battery" } };
  const alarm = { entityId: "alarm_control_panel.home", domain: "alarm_control_panel", state: "triggered", available: true, attributes: {} };
  assert.equal(resolveEntityIcon(snapshot, battery), "mdi:battery-20");
  assert.equal(resolveEntityAppearance(snapshot, alarm).color, "#f44336");
});

function fakeBridge(registry = {}) {
  const entity = { entityId: "sensor.example", domain: "sensor", state: "22", available: true, attributes: { device_class: "temperature" } };
  return {
    model: { snapshotRegistries: () => ({ entities: [{ entity_id: entity.entityId, ...registry }] }) },
    entities: { get: (id) => id === entity.entityId ? entity : undefined },
    client: { request: async () => ({ resources: {} }) },
  };
}
