import assert from "node:assert/strict";
import test from "node:test";

import { defaultPixelMugSetting, normalizePixelMugSetting, pixelMugDeviceSetting, pixelMugSettingFromDevice } from "../webapp/src/pixelMugConfig.js";

const lock = { entityId: "lock.front_door", domain: "lock", name: "Front door" };

test("PixelMug settings enforce dependent options", () => {
  assert.deepEqual(defaultPixelMugSetting(lock), {
    entityId: lock.entityId, domain: "lock", enabled: false, displayName: "Front door", notificationsEnabled: false, soundEnabled: false,
  });
  const disabled = normalizePixelMugSetting(lock, { enabled: false, displayName: "Entry", notificationsEnabled: true, soundEnabled: true });
  assert.equal(disabled.notificationsEnabled, false);
  assert.equal(disabled.soundEnabled, false);
  assert.equal(normalizePixelMugSetting(lock, { enabled: true, notificationsEnabled: false, soundEnabled: true }).soundEnabled, false);
  const sensor = { entityId: "sensor.current", domain: "sensor", name: "Current" };
  const sensorSetting = normalizePixelMugSetting(sensor, { enabled: true, notificationsEnabled: true, soundEnabled: true });
  assert.deepEqual([sensorSetting.notificationsEnabled, sensorSetting.soundEnabled], [false, false]);
});

test("PixelMug BLE payload includes renderer and notification settings", () => {
  const value = normalizePixelMugSetting(lock, { enabled: true, displayName: "Entry", notificationsEnabled: true, soundEnabled: true });
  assert.deepEqual(pixelMugDeviceSetting(value, "lan"), {
    v: 1, source: "lan", entityId: lock.entityId, domain: "lock", enabled: 1, displayName: "Entry", notificationsEnabled: 1, soundEnabled: 1,
  });
});

test("PixelMug device configuration restores the current entity settings", () => {
  const config = [
    { source: "external", entity_id: lock.entityId, name: "Wrong source", notify: true, sound: true },
    { source: "lan", entity_id: lock.entityId, domain: "lock", name: "Entry", state: "LOCKED", notify: true, sound: false },
  ];
  assert.deepEqual(pixelMugSettingFromDevice(lock, "lan", config), {
    entityId: lock.entityId,
    domain: "lock",
    enabled: true,
    displayName: "Entry",
    notificationsEnabled: true,
    soundEnabled: false,
  });
  assert.equal(pixelMugSettingFromDevice(lock, "lan", []).enabled, false);
});
