import test from "node:test";
import assert from "node:assert/strict";
import { dateTimeRelativeValue, formatDateTimeValue, parseDateTimeValue } from "../webapp/src/ha-ui/dateTimePresentation.js";

test("datetime presentation parses and formats HA ISO states", () => {
  const value = "2026-08-17T08:30:00.000Z";
  assert.equal(parseDateTimeValue(value).toISOString(), value);
  assert.match(formatDateTimeValue(value, "en-US"), /August 17, 2026/);
});

test("datetime card describes the configured moment relative to now", () => {
  assert.equal(dateTimeRelativeValue("2026-08-17T12:00:00.000Z", "en-US", Date.parse("2026-08-15T12:00:00.000Z")), "In 2 days");
  assert.equal(dateTimeRelativeValue("2026-08-15T10:00:00.000Z", "en-US", Date.parse("2026-08-15T12:00:00.000Z")), "2 hours ago");
});
