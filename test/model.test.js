import test from "node:test";
import assert from "node:assert/strict";
import { VIEWS, availableAction, buildAreaSections, buildGroups, entityFeatures, entityPowerAction, isDashboardEntityVisible, quickActions, stateDisplay } from "../webapp/model.js";
import { gatewayPrefixFromSearch, withBridgeMode, withMpsLaunch } from "../webapp/src/gatewayMode.js";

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
  capabilities: { power: { supported: true, value: true }, brightness: { supported: true, value: 50, min: 1, max: 100 } },
  cardFeatures: [{ type: "power", capability: "power", available: true }, { type: "brightness", capability: "brightness", available: true }],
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
  capabilities: { measurement: { supported: true, value: 23.5, unit: "°C" } },
  cardFeatures: [{ type: "measurement", capability: "measurement", available: true }],
  availableActions: [],
};
const snapshot = {
  entities: [light, sensor],
  registries: {
    devices: [{ id: "device-light", name: "客厅灯具" }, { id: "device-empty", name: "闲置设备" }],
    areas: [{ area_id: "living_room", name: "客厅", floor_id: "first_floor" }, { area_id: "bedroom", name: "卧室" }],
    floors: [{ floor_id: "first_floor", name: "一楼" }, { floor_id: "unused_floor", name: "空楼层" }],
    labels: [{ label_id: "important", name: "重要" }, { label_id: "evening", name: "夜间" }],
  },
  contracts: {
    light: { actions: {
      turnOff: { method: "turnOff", requires: ["power"], params: {}, ui: { control: "power" } },
      setBrightness: { method: "setBrightness", requires: ["brightness"], params: { percent: { type: "number" } }, ui: { control: "brightness" } },
      setColor: { method: "setColor", requires: ["color"], params: {}, ui: { control: "color" } },
    } },
  },
};

test("groups entities through device, area, and label views", () => {
  assert.deepEqual(VIEWS.map((view) => view.id), ["device", "area", "label", "pixelmug"]);
  assert.deepEqual(buildGroups(snapshot, "area").map((g) => [g.name, g.entities.length]), [["客厅", 2], ["卧室", 0]]);
  assert.deepEqual(buildGroups(snapshot, "device").map((g) => [g.name, g.entities.length]), [["客厅灯具", 1]]);
  assert.deepEqual(buildGroups(snapshot, "label").map((g) => [g.name, g.entities.length]), [["夜间", 1], ["重要", 1]]);
});

test("shows device-less Home Assistant helpers in a virtual Helpers group", () => {
  const helper = {
    entityId: "input_datetime.fixture_date",
    domain: "input_datetime",
    name: "Fixture Date",
    state: "2026-08-18",
    available: true,
    labelIds: [],
    attributes: { has_date: true, has_time: false },
  };
  const schedule = { entityId: "schedule.test_schedule", domain: "schedule", name: "Test Schedule", state: "on", available: true, labelIds: [], attributes: {} };
  const groups = buildGroups({ ...snapshot, entities: [...snapshot.entities, helper, schedule] }, "device");
  const helperGroup = groups.find((group) => group.id === "__helpers__");
  assert.deepEqual(helperGroup.entities.map((entity) => entity.entityId), ["input_datetime.fixture_date", "schedule.test_schedule"]);
});

test("hides system-management and diagnostic entities except explicitly visible domains", () => {
  const entities = [
    { ...sensor, entityId: "sensor.backup_manager_state", name: "Backup", deviceId: "device-backup" },
    { ...sensor, entityId: "sensor.radio_rssi", name: "Radio RSSI", deviceId: "device-radio" },
    { ...sensor, entityId: "number.radio_power", domain: "number", name: "Radio power", deviceId: "device-config" },
    { ...sensor, entityId: "device_tracker.jeejio_phone", domain: "device_tracker", name: "Jeejio phone", deviceId: "device-phone", labelIds: ["important"] },
    light,
  ];
  const systemSnapshot = {
    ...snapshot,
    entities,
    registries: {
      ...snapshot.registries,
      devices: [
        { id: "device-backup", name: "Backup" },
        { id: "device-radio", name: "Radio diagnostics" },
        { id: "device-config", name: "Radio configuration" },
        { id: "device-phone", name: "Jeejio phone" },
        { id: "device-light", name: "Living room light" },
      ],
      entities: [
        { entity_id: "sensor.backup_manager_state", platform: "backup" },
        { entity_id: "sensor.radio_rssi", platform: "zha", entity_category: "diagnostic" },
        { entity_id: "number.radio_power", platform: "zha", entity_category: "config" },
        { entity_id: "device_tracker.jeejio_phone", platform: "mobile_app", entity_category: "diagnostic" },
      ],
    },
  };

  assert.equal(isDashboardEntityVisible(systemSnapshot, entities[0]), false);
  assert.equal(isDashboardEntityVisible(systemSnapshot, entities[1]), false);
  assert.equal(isDashboardEntityVisible(systemSnapshot, entities[2]), true);
  assert.equal(isDashboardEntityVisible(systemSnapshot, entities[3]), true);
  assert.deepEqual(new Set(buildGroups(systemSnapshot, "device").map((group) => group.id)), new Set(["device-light", "device-config", "device-phone"]));
  assert.deepEqual(buildGroups(systemSnapshot, "label").find((group) => group.id === "important").entities.map((entity) => entity.entityId), ["light.living_room", "device_tracker.jeejio_phone"]);
});

test("area view nests areas under floors and appends unassigned areas", () => {
  assert.deepEqual(buildAreaSections(snapshot, "", "Other areas").map((section) => [section.name, section.areas.map((area) => area.name)]), [
    ["一楼", ["客厅"]],
    ["Other areas", ["卧室"]],
  ]);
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

test("an empty runtime feature list does not fall back to unavailable contract features", () => {
  const unavailable = { ...light, cardFeatures: [] };
  assert.deepEqual(entityFeatures(snapshot, unavailable, "card"), []);
  assert.deepEqual(quickActions(snapshot, unavailable), [{ method: "turnOff", schema: snapshot.contracts.light.actions.turnOff }]);
});

test("power action remains available independently from the tile feature", () => {
  assert.equal(entityPowerAction(snapshot, light), "turnOff");
  const offLight = { ...light, state: "off", availableActions: ["turnOn", "setBrightness"], actionAvailability: { turnOn: { available: true }, setBrightness: { available: true } } };
  const offSnapshot = { ...snapshot, contracts: { light: { actions: { ...snapshot.contracts.light.actions, turnOn: { method: "turnOn", requires: ["power"], params: {} } } } } };
  assert.equal(entityPowerAction(offSnapshot, offLight), "turnOn");
});

test("formats high-value entity state", () => {
  assert.equal(stateDisplay(light), "50%");
  assert.equal(stateDisplay(sensor), "23.5°C");
});
test("dashboard URL selects an isolated external gateway namespace", () => {
  const externalUrl = withBridgeMode("https://dashboard.example/app?theme=dark", "external");
  assert.equal(externalUrl, "https://dashboard.example/app?theme=dark&bridge=external");
  assert.equal(gatewayPrefixFromSearch(new URL(externalUrl).search), "ha.external");
  assert.equal(gatewayPrefixFromSearch(""), "ha");
});

test("dashboard URL carries the configured MPS application identity", () => {
  const url = new URL(withMpsLaunch("https://dashboard.example/app?bridge=external", { id: "ha-board", version: "1.2.3" }));
  assert.equal(url.searchParams.get("bridge"), "external");
  assert.equal(url.searchParams.get("mps_id"), "ha-board");
  assert.equal(url.searchParams.get("mps_version"), "1.2.3");
});
