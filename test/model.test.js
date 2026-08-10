import test from "node:test";
import assert from "node:assert/strict";
import { availableAction, buildGroups, entityPowerAction, quickActions, stateDisplay } from "../webapp/model.js";

const light = {
  entityId: "light.living_room",
  domain: "light",
  name: "客厅主灯",
  state: "on",
  available: true,
  deviceId: "device-light",
  areaId: "living_room",
  floorId: "first_floor",
  labelIds: ["important", "evening"],
  attributes: { brightness: 128 },
  availableActions: ["turnOff", "setBrightness"],
  actionAvailability: { turnOff: { available: true }, setBrightness: { available: true }, setColor: { available: false } },
};
const sensor = {
  entityId: "sensor.temperature",
  domain: "sensor",
  name: "客厅温度",
  state: "23.5",
  available: true,
  areaId: "living_room",
  floorId: "first_floor",
  labelIds: [],
  attributes: { unit_of_measurement: "°C" },
  availableActions: [],
};
const snapshot = {
  entities: [light, sensor],
  registries: {
    devices: [{ id: "device-light", name: "客厅灯具" }, { id: "device-empty", name: "闲置设备" }],
    areas: [{ area_id: "living_room", name: "客厅" }, { area_id: "bedroom", name: "卧室" }],
    floors: [{ floor_id: "first_floor", name: "一楼" }],
    labels: [{ label_id: "important", name: "重要" }, { label_id: "evening", name: "夜间" }],
  },
  catalog: {
    light: { actions: {
      turnOff: { method: "turnOff", params: {}, ui: { control: "power" } },
      setBrightness: { method: "setBrightness", params: { percent: { type: "number" } }, ui: { control: "brightness" } },
      setColor: { method: "setColor", params: {}, ui: { control: "color" } },
    } },
  },
};

test("groups the same entities through the four HA registry dimensions", () => {
  assert.deepEqual(buildGroups(snapshot, "area").map((g) => [g.name, g.entities.length]), [["客厅", 2], ["卧室", 0]]);
  assert.deepEqual(buildGroups(snapshot, "floor").map((g) => [g.name, g.entities.length]), [["一楼", 2]]);
  assert.deepEqual(buildGroups(snapshot, "device").map((g) => [g.name, g.entities.length]), [["客厅灯具", 1], ["闲置设备", 0]]);
  assert.deepEqual(buildGroups(snapshot, "label").map((g) => [g.name, g.entities.length]), [["夜间", 1], ["重要", 1]]);
});

test("search filters by friendly name and entity id", () => {
  assert.equal(buildGroups(snapshot, "area", "温度")[0].entities[0].entityId, "sensor.temperature");
  assert.equal(buildGroups(snapshot, "area", "light.living")[0].entities[0].entityId, "light.living_room");
});

test("actions are the catalog and runtime capability intersection", () => {
  assert.ok(availableAction(snapshot, light, "setBrightness"));
  assert.equal(availableAction(snapshot, light, "setColor"), undefined);
  assert.deepEqual(quickActions(snapshot, light).map((action) => action.method), ["turnOff", "setBrightness"]);
});

test("power action remains available independently from the tile feature", () => {
  assert.equal(entityPowerAction(snapshot, light), "turnOff");
  const offLight = { ...light, state: "off", availableActions: ["turnOn", "setBrightness"], actionAvailability: { turnOn: { available: true }, setBrightness: { available: true } } };
  const offSnapshot = { ...snapshot, catalog: { light: { actions: { ...snapshot.catalog.light.actions, turnOn: { method: "turnOn", params: {} } } } } };
  assert.equal(entityPowerAction(offSnapshot, offLight), "turnOn");
});

test("formats high-value entity state", () => {
  assert.equal(stateDisplay(light), "50%");
  assert.equal(stateDisplay(sensor), "23.5°C");
});
