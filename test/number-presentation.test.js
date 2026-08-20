import test from "node:test";
import assert from "node:assert/strict";
import { formatNumberValue, numberHistoryTimeRange, numberRelativeTime } from "../webapp/src/ha-ui/numberPresentation.js";

const t = (key, params = {}) => ({
  "number.secondsAgo": `${params.count} seconds ago`,
  "number.minuteAgo": "1 minute ago",
  "number.hoursAgo": `${params.count} hours ago`,
  "state.unavailable": "Unavailable",
})[key];

test("number presentation formats time since the value changed", () => {
  const now = Date.parse("2026-08-15T12:00:00Z");
  assert.equal(numberRelativeTime({ available: true, lastUpdated: "2026-08-15T11:59:00Z" }, t, now), "1 minute ago");
  assert.equal(numberRelativeTime({ available: true, lastUpdated: "2026-08-15T10:00:00Z" }, t, now), "2 hours ago");
  assert.equal(numberRelativeTime({ available: false, lastUpdated: "2026-08-15T10:00:00Z" }, t, now), "Unavailable");
});

test("number presentation uses HA-style unit spacing for device numbers and helpers", () => {
  const number = { state: "47", attributes: {}, capabilities: { value: { supported: true, value: 47, unit: "°C" } } };
  const inputNumber = { ...number, domain: "input_number" };
  assert.equal(formatNumberValue(number, "en-US"), "47 °C");
  assert.equal(formatNumberValue(inputNumber, "en-US"), "47 °C");
});

test("number history zooms to the entity's actual history and keeps a minimum visible span", () => {
  const now = Date.parse("2026-08-18T17:47:20Z");
  const recent = numberHistoryTimeRange([
    { time: new Date("2026-08-18T17:45:20Z") },
    { time: new Date("2026-08-18T17:46:43Z") },
  ], now, 24);
  assert.deepEqual(recent, { start: Date.parse("2026-08-18T17:45:20Z"), end: now, span: 120000 });

  const single = numberHistoryTimeRange([{ time: new Date(now) }], now, 24);
  assert.deepEqual(single, { start: now - 60000, end: now, span: 60000 });
});
