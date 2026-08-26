import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { PixelMugStateChannel, binaryState, parseRequest, pixelMugState } from "../bot/pixelmug-state-channel.js";

test("parses only valid MPY state requests", () => {
  assert.deepEqual(parseRequest("HAD1|SYNC"), { type: "SYNC" });
  assert.deepEqual(parseRequest("HAD1|GET|lan|switch.socket_1"), { type: "GET", source: "lan", entityId: "switch.socket_1" });
  assert.equal(parseRequest("HAD1|GET|other|switch.socket_1"), undefined);
  assert.equal(binaryState({ state: "on" }), "ON");
  assert.equal(binaryState("off"), "OFF");
  assert.equal(binaryState("unknown"), "");
  assert.equal(pixelMugState("lock.front_door", { state: "locked" }), "LOCKED");
  assert.equal(pixelMugState("lock.front_door", "unlocking"), "UNLOCKING");
  assert.equal(pixelMugState("lock.front_door", "unknown"), "");
  assert.equal(pixelMugState("sensor.temperature", "23"), "23");
  assert.equal(pixelMugState("sensor.temperature", { state: "23.66", capabilities: { measurement: { value: 23.66, unit: "°C", suggestedDisplayPrecision: 1 } } }), "23.7°C");
});

test("persists a lock subscription and pushes lock state transitions", async () => {
  const root = await mkdtemp(join(tmpdir(), "ha-lock-channel-"));
  const calls = [];
  const entity = { entityId: "lock.front_door", domain: "lock", state: "locked" };
  const bot = {
    getBoundDevices: async () => [{ talId: "PixelMugS1", deviceId: "mug-1", slot: 1 }],
    callDeviceAsync: async (chat, device, rpc, options) => calls.push({ chat, device, rpc, options }),
  };
  const device = {
    talId: "PixelMugS1",
    rpc: { pushMessage: ({ message }) => ({ method: "talMpyPushMessage", params: { message } }) },
    parseNotify: (items) => items,
  };
  const channel = await new PixelMugStateChannel({
    bot,
    device,
    bridges: { lan: { entities: { get: () => entity } } },
    storagePath: join(root, "subscriptions.json"),
  }).load();
  const ctx = { chat: { id: "chat-1", type: "private" } };

  await channel.setSubscription(ctx, "lan", entity, true, { displayName: "Entry", notificationsEnabled: false, soundEnabled: true });
  assert.deepEqual(calls.map((item) => item.rpc.params.message), [
    "HAD1|SUB|lan|lock.front_door",
    "HAD1|STATE|lan|lock.front_door|LOCKED",
  ]);
  assert.deepEqual(channel.forChat(ctx.chat, "lan").map((item) => ({ name: item.displayName, notify: item.notificationsEnabled, sound: item.soundEnabled })), [{ name: "Entry", notify: false, sound: false }]);

  await channel.handleStateChanged("lan", {
    entityId: entity.entityId,
    oldState: { state: "locked" },
    newState: { state: "unlocking" },
  });
  assert.equal(calls.at(-1).rpc.params.message, "HAD1|STATE|lan|lock.front_door|LOCKED");

  entity.state = "unlocked";
  await channel.handleDeviceNotify({
    from: { id: "mug-1" },
    tal: { notify: [{ name: "mpyVmEvent", params: { value: "HAD1|GET|lan|lock.front_door" } }] },
  });
  assert.equal(calls.at(-1).rpc.params.message, "HAD1|STATE|lan|lock.front_door|UNLOCKED");
});

test("persists a switch subscription and pushes state and events", async () => {
  const root = await mkdtemp(join(tmpdir(), "ha-state-channel-"));
  const calls = [];
  const entity = { entityId: "switch.socket_1", domain: "switch", state: "off" };
  const bot = {
    getBoundDevices: async () => [{ talId: "PixelMugS1", deviceId: "mug-1", slot: 1 }],
    callDeviceAsync: async (chat, device, rpc, options) => calls.push({ chat, device, rpc, options }),
  };
  const device = {
    talId: "PixelMugS1",
    rpc: { pushMessage: ({ message }) => ({ method: "talMpyPushMessage", params: { message } }) },
    parseNotify: (items) => items,
  };
  const channel = await new PixelMugStateChannel({
    bot,
    device,
    bridges: { lan: { entities: { get: () => entity } } },
    storagePath: join(root, "subscriptions.json"),
  }).load();
  const ctx = { chat: { id: "chat-1", type: "private" } };

  await channel.setSubscription(ctx, "lan", entity, true);
  assert.deepEqual(calls.map((item) => item.rpc.params.message), [
    "HAD1|SUB|lan|switch.socket_1",
    "HAD1|STATE|lan|switch.socket_1|OFF",
  ]);
  const saved = JSON.parse(await readFile(join(root, "subscriptions.json"), "utf8"));
  assert.equal(saved.subscriptions[0].objectId, "socket_1");
  assert.equal(saved.subscriptions[0].deviceId, "mug-1");

  await channel.handleStateChanged("lan", { entityId: entity.entityId, oldState: { state: "off" }, newState: { state: "on" } });
  assert.equal(calls.at(-1).rpc.params.message, "HAD1|EVENT|lan|switch.socket_1|OFF|ON");

  entity.state = "on";
  await channel.handleDeviceNotify({
    from: { id: "mug-1" },
    tal: { notify: [{ name: "mpyVmEvent", params: { value: "HAD1|GET|lan|switch.socket_1" } }] },
  });
  assert.equal(calls.at(-1).rpc.params.message, "HAD1|STATE|lan|switch.socket_1|ON");

  await channel.setSubscription(ctx, "lan", entity, false);
  assert.equal(calls.at(-1).rpc.params.message, "HAD1|REMOVE|lan|switch.socket_1");
  const removed = JSON.parse(await readFile(join(root, "subscriptions.json"), "utf8"));
  assert.deepEqual(removed.subscriptions, []);
});
