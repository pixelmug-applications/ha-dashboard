import test from "node:test";
import assert from "node:assert/strict";
import { dateRelativeTime, formatDateValue, parseLocalDate } from "../webapp/src/ha-ui/datePresentation.js";

test("date presentation formats a date without UTC timezone drift", () => {
  const date = parseLocalDate("2026-08-15");
  assert.equal(date.getFullYear(), 2026);
  assert.equal(date.getMonth(), 7);
  assert.equal(date.getDate(), 15);
  assert.equal(formatDateValue("2026-08-15", "en-US"), "August 15, 2026");
});

test("date presentation shows time since the value changed", () => {
  const t = (key, params = {}) => key === "date.secondsAgo" ? `${params.count} seconds ago` : key;
  const entity = { available: true, lastUpdated: "2026-08-15T11:59:30Z" };
  assert.equal(dateRelativeTime(entity, t, Date.parse("2026-08-15T12:00:00Z")), "30 seconds ago");
});
