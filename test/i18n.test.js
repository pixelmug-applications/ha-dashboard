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
