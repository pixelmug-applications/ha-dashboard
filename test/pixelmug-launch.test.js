import test from "node:test";
import assert from "node:assert/strict";
import { installPixelMugApp, mpsConfigFromLocation } from "../webapp/src/pixelMugLaunch.js";

const DEVICE = { deviceId: "mug-1", talId: "PixelMugS1", name: "Desk Mug" };

test("mpsConfigFromLocation reads bot-supplied launch parameters", () => {
  assert.deepEqual(mpsConfigFromLocation("?bridge=external&mps_id=ha-board&mps_version=1.2.3"), {
    id: "ha-board",
    version: "1.2.3",
  });
  assert.deepEqual(mpsConfigFromLocation("?mps_id=YOUR_MPS_ID&mps_version=0.1.0"), {
    id: "",
    version: "0.1.0",
  });
});

test("installPixelMugApp opens an already-installed MPS app without BLE", async () => {
  const phases = [];
  const calls = [];
  const webapp = {
    getDevices: async () => [DEVICE],
    subscribeDeviceEvents: async (device) => calls.push(["subscribe", device]),
    onDeviceEvent: () => {},
    callDevice: async (device, request) => {
      calls.push(["call", device, request]);
      return { result: { value: 264 } };
    },
  };

  const result = await installPixelMugApp(webapp, { id: "ha-board", version: "1.2.3" }, (phase) => phases.push(phase));

  assert.equal(result.device, DEVICE);
  assert.deepEqual(phases, ["finding", "requesting", "ready"]);
  assert.deepEqual(calls[1][2], {
    method: "talMpyExecOneScript",
    params: { id: "ha-board", version: "1.2.3" },
  });
});

test("installPixelMugApp waits for the device VM to report readiness", async () => {
  let eventHandler;
  const phases = [];
  const webapp = {
    getDevices: async () => [DEVICE],
    subscribeDeviceEvents: async () => {},
    onDeviceEvent: (handler) => { eventHandler = handler; },
    callDevice: async () => ({ result: 260 }),
  };

  const installing = installPixelMugApp(webapp, { id: "ha-board", version: "1.2.3" }, (phase) => phases.push(phase));
  await Promise.resolve();
  await Promise.resolve();
  eventHandler({ payload: { device: DEVICE, events: [{ name: "mpyVmEvent", params: { value: "MPS_IS_RUNNING" } }] } });
  await installing;

  assert.deepEqual(phases, ["finding", "requesting", "preparing", "ready"]);
});

test("installPixelMugApp reports missing configuration and missing bindings", async () => {
  await assert.rejects(
    installPixelMugApp({}, { id: "", version: "0.1.0" }),
    /not configured/i
  );
  await assert.rejects(
    installPixelMugApp({ getDevices: async () => [] }, { id: "ha-board", version: "0.1.0" }),
    /Bind a PixelMugS1/i
  );
});
