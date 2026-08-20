import test from "node:test";
import assert from "node:assert/strict";
import { buildSensorSeries, formatSensorValue, sensorModel, sensorStateChanges } from "../webapp/src/ha-ui/sensorPresentation.js";

function entity({ state = "12.4", deviceClass, stateClass, unit = "kWh", precision } = {}) {
  return {
    entityId: "sensor.fixture",
    domain: "sensor",
    state,
    available: true,
    attributes: {},
    capabilities: { measurement: { value: state, deviceClass, stateClass, unit, suggestedDisplayPrecision: precision } },
  };
}

test("classifies the seven sensor presentation models", () => {
  assert.equal(sensorModel(entity({ stateClass: "measurement" })), "measurement");
  assert.equal(sensorModel(entity({ stateClass: "measurement_angle" })), "measurement_angle");
  assert.equal(sensorModel(entity({ stateClass: "total" })), "total");
  assert.equal(sensorModel(entity({ stateClass: "total_increasing" })), "total_increasing");
  assert.equal(sensorModel(entity({ stateClass: undefined })), "numeric");
  assert.equal(sensorModel(entity({ state: "healthy", stateClass: undefined, unit: "" })), "state");
  assert.equal(sensorModel(entity({ state: "2026-08-18", deviceClass: "date", stateClass: undefined, unit: "" })), "temporal");
});

test("formats sensor values with HA-style unit spacing and precision", () => {
  assert.equal(formatSensorValue(entity({ state: "12.4", deviceClass: "energy", precision: 2 }), "en-US"), "12.40 kWh");
  assert.equal(formatSensorValue(entity({ state: "21.500", deviceClass: "temperature", unit: "°C" }), "en-US"), "21.5 °C");
  assert.equal(formatSensorValue(entity({ state: "2026-08-18", deviceClass: "date", unit: "" }), "en-US"), "August 18, 2026");
});

test("uses recorder statistics for measurement and total sensors", () => {
  const statistics = [
    { start: 1_776_729_600, min: 10, mean: 11, max: 12, sum: 20, state: 20 },
    { start: 1_776_730_000, min: 11, mean: 12, max: 13, sum: 24, state: 24 },
  ];
  const measured = buildSensorSeries(entity({ stateClass: "measurement" }), [], statistics);
  assert.deepEqual(measured.map(({ value }) => value), [11, 12]);
  const total = buildSensorSeries(entity({ stateClass: "total" }), [], statistics);
  assert.deepEqual(total.map(({ value, change }) => [value, change]), [[20, 0], [24, 4]]);
});

test("handles total-increasing resets and compact history timestamps", () => {
  const history = [
    { s: "10", lc: 1_776_729_600 },
    { s: "14", lc: 1_776_730_000 },
    { s: "2", lc: 1_776_730_400 },
  ];
  const series = buildSensorSeries(entity({ stateClass: "total_increasing" }), history, []);
  assert.deepEqual(series.map(({ value, change }) => [value, change]), [[0, 0], [4, 4], [6, 2]]);
  assert.equal(series[0].time.getUTCFullYear(), 2026);
  assert.equal(sensorStateChanges(history).length, 3);
});
