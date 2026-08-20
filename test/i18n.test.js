import test from "node:test";
import assert from "node:assert/strict";
import { detectLocale, messages, translate } from "../webapp/src/i18n.js";

test("Chinese and English resources have the same keys", () => {
  assert.deepEqual(flatten(messages["zh-CN"]), flatten(messages["en-US"]));
});

test("translates and interpolates UI text", () => {
  assert.equal(translate("view.device", "zh-CN"), "设备");
  assert.equal(translate("view.device", "en-US"), "Devices");
  assert.equal(translate("browse.entities", "en-US", { count: 3 }), "3 entities");
  assert.equal(translate("state.mowing", "en-US"), "Mowing");
  assert.equal(translate("state.paused", "en-US"), "Paused");
  assert.equal(translate("state.docked", "en-US"), "Docked");
  assert.equal(translate("state.cleaning", "en-US"), "Cleaning");
  assert.equal(translate("state.returning", "en-US"), "Returning to dock");
  assert.equal(translate("option.yes", "en-US"), "Yes");
  assert.equal(translate("option.eco", "en-US"), "Eco");
  assert.equal(translate("option.boost", "zh-CN"), "增强");
  assert.equal(translate("option.normal", "en-US"), "Normal");
  assert.equal(translate("field.currentTemperature", "en-US"), "Current temperature");
  assert.equal(translate("field.currentHumidity", "en-US"), "Current humidity");
  assert.equal(translate("state.heat", "en-US"), "Heat");
  assert.equal(translate("state.heating", "en-US"), "Heating");
  assert.equal(translate("state.cool", "zh-CN"), "制冷");
  assert.equal(translate("option.no", "zh-CN"), "否");
  assert.equal(translate("state.opening", "en-US"), "Opening");
  assert.equal(translate("state.closing", "en-US"), "Closing");
});

test("uses JeeWeb.Language as the only locale source", () => {
  const previous = globalThis.JeeWeb;
  globalThis.JeeWeb = { Language: "zh-CN" };
  assert.equal(detectLocale(), "zh-CN");
  globalThis.JeeWeb = { Language: "zh-TW" };
  assert.equal(detectLocale(), "en-US");
  globalThis.JeeWeb = { Language: "en-US" };
  assert.equal(detectLocale(), "en-US");
  if (previous === undefined) delete globalThis.JeeWeb;
  else globalThis.JeeWeb = previous;
});

function flatten(value, prefix = "") {
  return Object.entries(value).flatMap(([key, item]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return item && typeof item === "object" ? flatten(item, path) : [path];
  }).sort();
}
