import test from "node:test";
import assert from "node:assert/strict";
import { detailControlMethods } from "../webapp/src/ha-ui/detailControlMethods.js";
import { openNativeColorPicker } from "../webapp/src/ha-ui/colorPicker.js";

function snapshotFor(domain, methods) {
  return { catalog: { [domain]: { actions: Object.fromEntries(methods.map((method) => [method, { method, params: {} }])) } } };
}

function entity(domain, methods, attributes = {}) {
  return { entityId: `${domain}.example`, domain, state: "on", attributes, availableActions: methods, actionAvailability: {} };
}

test("detail controls only consume select methods that have renderable options", () => {
  const methods = ["setTemperature", "setHvacMode"];
  const snapshot = snapshotFor("climate", methods);
  assert.deepEqual([...detailControlMethods(snapshot, entity("climate", methods))], ["setTemperature"]);
  assert.deepEqual([...detailControlMethods(snapshot, entity("climate", methods, { hvac_modes: ["heat", "cool"] }))], methods);
});

test("detail controls consume alarm actions but leave trigger to the catalog form", () => {
  const methods = ["disarm", "armHome", "armAway", "trigger"];
  const snapshot = snapshotFor("alarm_control_panel", methods);
  assert.deepEqual([...detailControlMethods(snapshot, entity("alarm_control_panel", methods))], ["disarm", "armHome", "armAway"]);
});

test("color picker uses showPicker and falls back for older WebViews", () => {
  let shown = 0;
  let clicked = 0;
  assert.equal(openNativeColorPicker({ showPicker() { shown += 1; }, click() { clicked += 1; } }), true);
  assert.deepEqual([shown, clicked], [1, 0]);
  assert.equal(openNativeColorPicker({ showPicker() { throw new Error("unsupported"); }, click() { clicked += 1; } }), true);
  assert.equal(clicked, 1);
});
