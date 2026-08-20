import test from "node:test";
import assert from "node:assert/strict";
import { extractForecast, weatherColor, weatherIcon } from "../webapp/src/ha-ui/weatherPresentation.js";

test("weather forecast response supports the current HA service response shape", () => {
  const forecast = [{ datetime: "2026-08-15T00:00:00+08:00", condition: "sunny", temperature: 28 }];
  assert.deepEqual(extractForecast({ response: { "weather.home": { forecast } } }, "weather.home"), forecast);
  assert.deepEqual(extractForecast({ "weather.home": { forecast } }, "weather.home"), forecast);
});

test("weather conditions map to stable MDI icons and semantic colors", () => {
  assert.equal(weatherIcon("lightning-rainy"), "mdi:weather-lightning-rainy");
  assert.equal(weatherIcon("not-a-condition"), "mdi:weather-partly-cloudy");
  assert.equal(weatherColor("sunny"), "#fbc02d");
  assert.equal(weatherColor("rainy"), "#4b86b4");
});
