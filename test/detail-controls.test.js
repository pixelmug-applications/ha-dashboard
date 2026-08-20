import test from "node:test";
import assert from "node:assert/strict";
import { detailControlMethods } from "../webapp/src/ha-ui/detailControlMethods.js";
import { hsvToRgb, kelvinToRgb, resolveLightControlMode, rgbToHsv } from "../webapp/src/ha-ui/colorPicker.js";
import { formatTimerDuration, splitDuration, timerDisplay } from "../webapp/src/ha-ui/timerPresentation.js";

function snapshotFor(domain, methods, features) {
  return { contracts: { [domain]: {
    features: { detail: features.map((type) => ({ type, capability: type })) },
    actions: Object.fromEntries(methods.map((method) => [method, { method, params: {} }])),
  } } };
}

function entity(domain, methods, capabilities = {}) {
  return { entityId: `${domain}.example`, domain, state: "on", attributes: {}, capabilities, availableActions: methods, actionAvailability: {} };
}

test("detail controls only consume select methods that have renderable options", () => {
  const methods = ["setTemperature", "setHvacMode"];
  const snapshot = snapshotFor("climate", methods, ["targetTemperature", "hvacMode"]);
  assert.deepEqual([...detailControlMethods(snapshot, entity("climate", methods, { targetTemperature: { supported: true, value: 22 }, hvacMode: { supported: true, options: [] } }))], ["setTemperature"]);
  assert.deepEqual([...detailControlMethods(snapshot, entity("climate", methods, { targetTemperature: { supported: true, value: 22 }, hvacMode: { supported: true, options: ["heat", "cool"] } }))], methods);
});

test("detail controls consume alarm actions but leave trigger to the catalog form", () => {
  const methods = ["disarm", "armHome", "armAway", "trigger"];
  const snapshot = snapshotFor("alarm_control_panel", methods, ["alarm", "armHome", "armAway", "trigger"]);
  assert.deepEqual([...detailControlMethods(snapshot, entity("alarm_control_panel", methods, { alarm: { supported: true } }))], ["disarm", "armHome", "armAway"]);
});

test("detail controls are selected by contract features instead of entity domain", () => {
  const methods = ["setTemperature"];
  const snapshot = snapshotFor("vendor_thermostat", methods, ["targetTemperature"]);
  const custom = entity("vendor_thermostat", methods, { targetTemperature: { supported: true, value: 20 } });
  assert.deepEqual([...detailControlMethods(snapshot, custom)], methods);
});

test("pure power light uses the standard light control instead of generic service buttons", () => {
  const methods = ["turnOn", "turnOff", "toggle"];
  const snapshot = snapshotFor("light", methods, ["power"]);
  const light = entity("light", methods, { power: { supported: true, value: true } });
  assert.deepEqual([...detailControlMethods(snapshot, light)], methods);
});

test("switch power control consumes generic power service buttons", () => {
  const methods = ["turnOn", "turnOff", "toggle"];
  const snapshot = snapshotFor("switch", methods, ["power"]);
  const powerSwitch = entity("switch", methods, { power: { supported: true, value: true } });
  assert.deepEqual([...detailControlMethods(snapshot, powerSwitch)], methods);
});

test("input boolean detail control consumes generic power service buttons", () => {
  const methods = ["turnOn", "turnOff", "toggle"];
  const snapshot = snapshotFor("input_boolean", methods, ["power"]);
  const helper = entity("input_boolean", methods, { power: { supported: true, value: true } });
  assert.deepEqual([...detailControlMethods(snapshot, helper)], methods);
});

test("automation detail consumes toggle and run actions", () => {
  const methods = ["turnOn", "turnOff", "toggle", "trigger"];
  const snapshot = snapshotFor("automation", methods, ["power", "run"]);
  const automation = entity("automation", methods, { power: { supported: true, value: true }, run: { supported: true } });
  assert.deepEqual([...detailControlMethods(snapshot, automation)], methods);
});

test("script detail consumes native run and cancel actions", () => {
  const methods = ["run", "cancel"];
  const snapshot = snapshotFor("script", methods, ["run", "cancel"]);
  const script = entity("script", methods, { activity: { supported: true, running: false } });
  assert.deepEqual([...detailControlMethods(snapshot, script)], methods);
});

test("timer detail consumes all native timer actions", () => {
  const methods = ["start", "pause", "cancel", "finish", "change"];
  const snapshot = snapshotFor("timer", methods, ["timer"]);
  const timer = entity("timer", methods, { timer: { supported: true, duration: "00:05:00" } });
  assert.deepEqual([...detailControlMethods(snapshot, timer)], methods);
});

test("schedule detail consumes the response-only schedule action", () => {
  const methods = ["getSchedule"];
  const snapshot = snapshotFor("schedule", methods, ["schedule"]);
  const schedule = entity("schedule", methods, { schedule: { supported: true, active: true } });
  assert.deepEqual([...detailControlMethods(snapshot, schedule)], methods);
});

test("counter detail consumes its native helper actions", () => {
  const methods = ["increment", "decrement", "reset", "setValue"];
  const snapshot = snapshotFor("counter", methods, ["value"]);
  const counter = entity("counter", methods, { value: { supported: true, type: "number", value: 80 } });
  assert.deepEqual(new Set(detailControlMethods(snapshot, counter)), new Set(methods));
});

test("timer presentation formats configured and remaining durations", () => {
  assert.deepEqual(splitDuration("01:05:09"), { hours: 1, minutes: 5, seconds: 9 });
  assert.equal(formatTimerDuration(293), "4:53");
  const t = (key) => ({ "timer.paused": "Paused", "timer.idle": "Idle" })[key] || key;
  assert.equal(timerDisplay({ state: "paused", available: true, capabilities: { timer: { remaining: "00:04:56" } } }, t), "4:56 (Paused)");
  assert.equal(timerDisplay({ state: "idle", available: true, capabilities: { timer: {} } }, t), "Idle");
});

test("cover detail control consumes position and directional actions", () => {
  const methods = ["open", "close", "stop", "setPosition", "openTilt", "closeTilt", "stopTilt", "setTiltPosition"];
  const snapshot = snapshotFor("cover", methods, ["open", "stop", "close", "position", "tilt"]);
  const cover = entity("cover", methods, {
    position: { supported: true, value: 65 },
    tilt: { supported: true, value: 35 },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, cover)), new Set(methods));
});

test("valve detail control consumes position and directional actions", () => {
  const methods = ["open", "close", "stop", "setPosition"];
  const snapshot = snapshotFor("valve", methods, ["open", "stop", "close", "position"]);
  const valve = entity("valve", methods, { position: { supported: true, value: 36 } });
  assert.deepEqual(new Set(detailControlMethods(snapshot, valve)), new Set(methods));
});

test("lawn mower detail control consumes its dedicated actions", () => {
  const methods = ["startMowing", "pause", "dock"];
  const snapshot = snapshotFor("lawn_mower", methods, ["activity", "start", "pause", "dock"]);
  assert.deepEqual(new Set(detailControlMethods(snapshot, entity("lawn_mower", methods))), new Set(methods));
});

test("vacuum detail control consumes all dedicated actions", () => {
  const methods = ["start", "pause", "stop", "returnToBase", "locate", "cleanSpot"];
  const snapshot = snapshotFor("vacuum", methods, ["activity", "start", "pause", "stop", "returnToBase", "locate", "cleanSpot"]);
  assert.deepEqual(new Set(detailControlMethods(snapshot, entity("vacuum", methods))), new Set(methods));
});

test("fan detail control consumes power, speed and oscillation actions", () => {
  const methods = ["turnOn", "turnOff", "toggle", "setPercentage", "oscillate"];
  const snapshot = snapshotFor("fan", methods, ["power", "percentage", "oscillation"]);
  const fan = entity("fan", methods, {
    power: { supported: true, value: true },
    percentage: { supported: true, value: 40 },
    oscillation: { supported: true, value: true },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, fan)), new Set(methods));
});

test("water heater detail control consumes power, temperature and operation mode actions", () => {
  const methods = ["turnOn", "turnOff", "setTemperature", "setOperationMode"];
  const snapshot = snapshotFor("water_heater", methods, ["power", "targetTemperature", "operationMode"]);
  const waterHeater = entity("water_heater", methods, {
    power: { supported: true, value: true },
    targetTemperature: { supported: true, value: 57, current: 46, min: 35, max: 75, step: 1 },
    operationMode: { supported: true, value: "eco", options: ["eco", "off", "boost"] },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, waterHeater)), new Set(methods));
});

test("humidifier detail control consumes power, humidity and mode actions", () => {
  const methods = ["turnOn", "turnOff", "setHumidity", "setMode"];
  const snapshot = snapshotFor("humidifier", methods, ["power", "humidity", "mode"]);
  const humidifier = entity("humidifier", methods, {
    power: { supported: true, value: true },
    humidity: { supported: true, value: 56, current: 42, min: 30, max: 80, step: 1 },
    mode: { supported: true, value: "eco", options: ["normal", "eco"] },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, humidifier)), new Set(methods));
});

test("climate detail control consumes power, target temperature and HVAC mode actions", () => {
  const methods = ["turnOn", "turnOff", "setTemperature", "setHvacMode"];
  const snapshot = snapshotFor("climate", methods, ["power", "targetTemperature", "hvacMode"]);
  const climate = entity("climate", methods, {
    power: { supported: true, value: true },
    targetTemperature: { supported: true, value: 23, current: 21.5, min: 7, max: 35, step: 0.5, unit: "°C" },
    hvacMode: { supported: true, value: "heat", options: ["auto", "heat", "cool", "off"] },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, climate)), new Set(methods));
});

test("lock detail control consumes lock, unlock and open actions", () => {
  const methods = ["lock", "unlock", "open"];
  const snapshot = snapshotFor("lock", methods, ["lock", "open"]);
  const lock = entity("lock", methods, { lock: { supported: true, locked: true }, open: { supported: true } });
  assert.deepEqual(new Set(detailControlMethods(snapshot, lock)), new Set(methods));
});

test("weather detail consumes forecast loading instead of showing a generic action form", () => {
  const methods = ["getForecast"];
  const snapshot = snapshotFor("weather", methods, ["weather", "forecast"]);
  const weather = entity("weather", methods, { forecast: { supported: true, types: ["daily", "hourly"] } });
  assert.deepEqual([...detailControlMethods(snapshot, weather)], methods);
});

test("media player detail consumes native power, playback and volume actions", () => {
  const methods = ["turnOn", "turnOff", "play", "pause", "stop", "setVolume", "playMedia"];
  const snapshot = snapshotFor("media_player", methods, ["power", "playback", "volume", "media"]);
  const player = entity("media_player", methods, {
    power: { supported: true, value: true },
    playback: { supported: true, value: "playing" },
    volume: { supported: true, value: 0.42, min: 0, max: 1 },
    media: { supported: true, title: "Fixture Track", artist: "Bubble" },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, player)), new Set(methods));
});

test("remote detail consumes its native toggle and hides raw command parameters", () => {
  const methods = ["turnOn", "turnOff", "sendCommand"];
  const snapshot = snapshotFor("remote", methods, ["power", "command"]);
  const remote = entity("remote", methods, { power: { supported: true, value: true }, command: { supported: true } });
  assert.deepEqual(new Set(detailControlMethods(snapshot, remote)), new Set(methods));
});

test("siren detail consumes native power actions and their optional parameters", () => {
  const methods = ["turnOn", "turnOff", "toggle"];
  const snapshot = snapshotFor("siren", methods, ["power", "tone", "duration", "volume"]);
  const siren = entity("siren", methods, {
    power: { supported: true, value: false }, tone: { supported: true, options: ["alarm", "fire"] },
    duration: { supported: true }, volume: { supported: true, min: 0, max: 1 },
  });
  assert.deepEqual(new Set(detailControlMethods(snapshot, siren)), new Set(methods));
});

test("button detail consumes press for its native header action", () => {
  const methods = ["press"];
  const snapshot = snapshotFor("button", methods, ["action", "history"]);
  assert.deepEqual([...detailControlMethods(snapshot, entity("button", methods))], methods);
});

test("number detail consumes setValue for its native header slider", () => {
  const methods = ["setValue"];
  const snapshot = snapshotFor("number", methods, ["value", "history"]);
  const number = entity("number", methods, { value: { supported: true, type: "number", value: 85, min: 0, max: 100, step: 1 } });
  assert.deepEqual([...detailControlMethods(snapshot, number)], methods);
});

test("date detail consumes setValue for its native date picker", () => {
  const methods = ["setValue"];
  const snapshot = snapshotFor("date", methods, ["value", "history"]);
  const date = entity("date", methods, { value: { supported: true, type: "date", value: "2026-08-15" } });
  assert.deepEqual([...detailControlMethods(snapshot, date)], methods);
});

test("datetime detail consumes setValue for its combined date and time control", () => {
  const methods = ["setValue"];
  const snapshot = snapshotFor("datetime", methods, ["value", "history"]);
  const datetime = entity("datetime", methods, { value: { supported: true, type: "datetime", value: "2026-08-17T08:30:00.000Z" } });
  assert.deepEqual([...detailControlMethods(snapshot, datetime)], methods);
});

test("text detail consumes setValue for its native editor", () => {
  const methods = ["setValue"];
  const snapshot = snapshotFor("text", methods, ["value", "history"]);
  const textEntity = entity("text", methods, { value: { supported: true, type: "string", value: "Fixture hub", min: 0, max: 100, mode: "text" } });
  assert.deepEqual([...detailControlMethods(snapshot, textEntity)], methods);
});

test("time detail consumes setValue for its native time editor", () => {
  const methods = ["setValue"];
  const snapshot = snapshotFor("time", methods, ["value", "history"]);
  const timeEntity = entity("time", methods, { value: { supported: true, type: "time", value: "08:30:00" } });
  assert.deepEqual([...detailControlMethods(snapshot, timeEntity)], methods);
});

test("todo detail consumes list loading and item mutations", () => {
  const methods = ["getItems", "addItem", "updateItem", "removeItem", "removeCompletedItems"];
  const snapshot = snapshotFor("todo", methods, ["items", "addItem", "updateItem", "removeItem", "history"]);
  const todo = entity("todo", methods, { items: { supported: true, incomplete: 2 } });
  assert.deepEqual(new Set(detailControlMethods(snapshot, todo)), new Set(methods));
});

test("embedded color picker converts RGB and HSV without a native WebView dialog", () => {
  assert.deepEqual(hsvToRgb(0, 100, 100), [255, 0, 0]);
  assert.deepEqual(hsvToRgb(120, 100, 100), [0, 255, 0]);
  assert.deepEqual(rgbToHsv([255, 0, 0]), { hue: 0, saturation: 100, value: 100 });
});

test("color temperature visualization changes from warm to cool white", () => {
  const warm = kelvinToRgb(2200);
  const cool = kelvinToRgb(6500);
  assert.ok(warm[0] > warm[2]);
  assert.ok(cool[2] > warm[2]);
});

test("brightness updates preserve the selected light control mode", () => {
  assert.equal(resolveLightControlMode({ current: "brightness", previousColorMode: "rgb", colorMode: "rgb", active: true, canColor: true, canTemperature: true }), "brightness");
  assert.equal(resolveLightControlMode({ current: "brightness", previousColorMode: "rgb", colorMode: "color_temp", active: true, canColor: true, canTemperature: true }), "temperature");
  assert.equal(resolveLightControlMode({ current: "color", previousColorMode: "rgb", colorMode: "rgb", active: false, canColor: true, canTemperature: true }), "brightness");
});
