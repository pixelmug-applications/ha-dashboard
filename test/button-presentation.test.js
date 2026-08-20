import test from "node:test";
import assert from "node:assert/strict";
import { buttonRelativeTime } from "../webapp/src/ha-ui/buttonPresentation.js";

const t = (key, params = {}) => ({
  "button.justNow": "Just now",
  "button.secondsAgo": `${params.count} seconds ago`,
  "button.minuteAgo": "1 minute ago",
  "button.minutesAgo": `${params.count} minutes ago`,
  "button.hourAgo": "1 hour ago",
  "button.hoursAgo": `${params.count} hours ago`,
  "button.dayAgo": "1 day ago",
  "button.daysAgo": `${params.count} days ago`,
  "state.unknown": "Unknown",
  "state.unavailable": "Unavailable",
})[key];

function button(state, overrides = {}) {
  return { domain: "button", state, available: true, capabilities: {}, ...overrides };
}

test("button relative time uses the entity timestamp as last pressed time", () => {
  const now = Date.parse("2026-08-14T12:00:00Z");
  assert.equal(buttonRelativeTime(button("2026-08-14T11:59:56Z"), t, now), "4 seconds ago");
  assert.equal(buttonRelativeTime(button("2026-08-14T11:59:00Z"), t, now), "1 minute ago");
  assert.equal(buttonRelativeTime(button("2026-08-14T10:00:00Z"), t, now), "2 hours ago");
});

test("button relative time honors unavailable and unknown states", () => {
  assert.equal(buttonRelativeTime(button("unknown"), t), "Unknown");
  assert.equal(buttonRelativeTime(button("unavailable", { available: false }), t), "Unavailable");
});
