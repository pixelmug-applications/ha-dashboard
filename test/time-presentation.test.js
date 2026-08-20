import test from "node:test";
import assert from "node:assert/strict";
import { formatTimeValue, parseTimeValue } from "../webapp/src/ha-ui/timePresentation.js";

test("time presentation parses HA time states and follows locale hour cycles", () => {
  assert.deepEqual(parseTimeValue("08:30:00"), { hour: 8, minute: 30, second: 0 });
  assert.equal(formatTimeValue("08:30:00", "en-US"), "8:30 AM");
  assert.equal(formatTimeValue("20:05:00", "en-GB"), "20:05");
});
