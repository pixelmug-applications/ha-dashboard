import test from "node:test";
import assert from "node:assert/strict";
import { eventOccurredAt, eventRelativeTime, eventType } from "../webapp/src/ha-ui/eventPresentation.js";

const t = (key, params = {}) => ({
  "event.secondsAgo": `${params.count} seconds ago`,
  "event.minuteAgo": "1 minute ago",
  "event.hoursAgo": `${params.count} hours ago`,
  "state.unknown": "Unknown",
})[key];

test("event presentation reads the standard event capability", () => {
  const entity = { state: "2026-08-14T12:00:00Z", available: true, attributes: {}, capabilities: { event: { value: "pressed", occurredAt: "2026-08-14T13:00:00Z" } } };
  assert.equal(eventOccurredAt(entity), "2026-08-14T13:00:00Z");
  assert.equal(eventType(entity), "pressed");
  assert.equal(eventRelativeTime(entity, t, Date.parse("2026-08-14T15:00:00Z")), "2 hours ago");
});

test("event presentation falls back to native state and attributes", () => {
  const entity = { state: "2026-08-14T12:00:00Z", available: true, attributes: { event_type: "double_press" }, capabilities: {} };
  assert.equal(eventOccurredAt(entity), entity.state);
  assert.equal(eventType(entity), "double_press");
  assert.equal(eventRelativeTime(entity, t, Date.parse("2026-08-14T12:00:30Z")), "30 seconds ago");
});
