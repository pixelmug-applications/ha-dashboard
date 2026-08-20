import { availableAction, entityCapability, entityFeatures } from "../../model.js";

const FEATURE_METHODS = {
  brightness: ["setBrightness"], color: ["setColor"], colorTemperature: ["setColorTemperature"],
  targetTemperature: ["setTemperature"], hvacMode: ["setHvacMode"], position: ["setPosition"],
  percentage: ["setPercentage"], oscillation: ["oscillate"], volume: ["setVolume"],
  humidity: ["setHumidity"], mode: ["setMode"], operationMode: ["setOperationMode"],
  value: ["setValue"], selection: ["selectOption"], alarm: ["disarm"],
  armHome: ["armHome"], armAway: ["armAway"], armNight: ["armNight"],
};

export function detailControlMethods(snapshot, entity) {
  const features = entityFeatures(snapshot, entity, "detail");
  const methods = features.flatMap((feature) => FEATURE_METHODS[feature.type] || []);
  const component = entity.presentation?.component || snapshot.contracts?.[entity.domain]?.presentation?.component || entity.domain;
  const hasLightControl = component === "light" && features.some((feature) => ["power", "brightness", "color", "colorTemperature"].includes(feature.type));
  const hasSwitchControl = component === "switch" && features.some((feature) => feature.type === "power");
  const hasInputBooleanControl = component === "input_boolean" && features.some((feature) => feature.type === "power");
  if (hasLightControl || hasSwitchControl || hasInputBooleanControl) {
    methods.push("turnOn", "turnOff", "toggle");
  }
  if (component === "cover") {
    methods.push("open", "close", "stop", "setPosition", "openTilt", "closeTilt", "stopTilt", "setTiltPosition");
  }
  if (component === "valve") methods.push("open", "close", "stop", "setPosition");
  if (component === "lawn_mower") methods.push("startMowing", "pause", "dock");
  if (component === "vacuum") methods.push("start", "pause", "stop", "returnToBase", "locate", "cleanSpot");
  if (component === "fan") methods.push("turnOn", "turnOff", "toggle", "setPercentage", "oscillate");
  if (component === "water_heater") methods.push("turnOn", "turnOff", "setTemperature", "setOperationMode");
  if (component === "humidifier") methods.push("turnOn", "turnOff", "setHumidity", "setMode");
  if (component === "climate") methods.push("turnOn", "turnOff", "setTemperature", "setHvacMode");
  if (component === "weather") methods.push("getForecast");
  if (component === "media_player") methods.push("turnOn", "turnOff", "play", "pause", "stop", "setVolume", "playMedia");
  if (component === "remote") methods.push("turnOn", "turnOff", "sendCommand");
  if (component === "siren") methods.push("turnOn", "turnOff", "toggle");
  if (component === "alarm_control_panel") methods.push("disarm", "armHome", "armAway", "armNight");
  if (component === "automation") methods.push("turnOn", "turnOff", "toggle", "trigger");
  if (component === "script") methods.push("run", "cancel");
  if (component === "timer") methods.push("start", "pause", "cancel", "finish", "change");
  if (component === "schedule") methods.push("getSchedule");
  if (component === "counter") methods.push("increment", "decrement", "reset", "setValue");
  if (component === "todo") methods.push("getItems", "addItem", "updateItem", "removeItem", "removeCompletedItems");
  if (component === "button") methods.push("press");
  if (component === "lock") methods.push("lock", "unlock", "open");
  return new Set(methods.filter((method) => availableAction(snapshot, entity, method) && canRender(entity, method, component)));
}

function canRender(entity, method, component) {
  if (method === "setHvacMode") return Boolean(entityCapability(entity, "hvacMode")?.options?.length);
  if (method === "setMode") return Boolean(entityCapability(entity, "mode")?.options?.length);
  if (method === "setOperationMode") return Boolean(entityCapability(entity, "operationMode")?.options?.length);
  if (method === "selectOption") return Boolean(entityCapability(entity, "selection")?.options?.length);
  if (method === "setValue") return entityCapability(entity, "value")?.type === "number" || ["date", "datetime", "text", "time"].includes(component);
  return true;
}
