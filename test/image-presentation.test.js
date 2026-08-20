import test from "node:test";
import assert from "node:assert/strict";
import { formatImageUpdatedAt, imageRelativeTime, imageUpdatedAt } from "../webapp/src/ha-ui/imagePresentation.js";

const t = (key, values = {}) => ({ "image.secondsAgo": `${values.count} seconds ago`, "image.minuteAgo": "1 minute ago" })[key] || key;

test("image presentation uses the image state as its update timestamp", () => {
  const entity = { available: true, state: "2026-08-15T04:05:00Z", lastUpdated: "2026-08-15T04:06:00Z", capabilities: { image: { supported: true, updatedAt: "2026-08-15T04:05:00Z" } } };
  assert.equal(imageUpdatedAt(entity).toISOString(), "2026-08-15T04:05:00.000Z");
  assert.equal(imageRelativeTime(entity, t, Date.parse("2026-08-15T04:05:56Z")), "56 seconds ago");
  assert.match(formatImageUpdatedAt(entity, "en-US"), /August 15, 2026/);
});

test("image presentation falls back to lastUpdated when HA state is unknown", () => {
  const entity = { available: true, state: "unknown", lastUpdated: "2026-08-15T04:05:00Z", capabilities: { image: { supported: true, updatedAt: "unknown" } } };
  assert.equal(imageUpdatedAt(entity).toISOString(), "2026-08-15T04:05:00.000Z");
  assert.equal(imageRelativeTime(entity, t, Date.parse("2026-08-15T04:06:00Z")), "1 minute ago");
});
