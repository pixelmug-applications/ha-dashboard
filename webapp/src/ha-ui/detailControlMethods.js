import { availableAction } from "../../model.js";

const DOMAIN_METHODS = {
  light: ["turnOn", "turnOff", "toggle", "setBrightness", "setColor", "setColorTemperature"],
  climate: ["setTemperature", "setHvacMode"],
  cover: ["setPosition"], valve: ["setPosition"],
  fan: ["setPercentage", "oscillate"],
  media_player: ["setVolume"],
  number: ["setValue"], input_number: ["setValue"],
  select: ["selectOption"], input_select: ["selectOption"],
  humidifier: ["setHumidity", "setMode"],
  water_heater: ["setTemperature", "setOperationMode"],
  alarm_control_panel: ["disarm", "armHome", "armAway", "armNight"],
};

export function detailControlMethods(snapshot, entity) {
  return new Set((DOMAIN_METHODS[entity.domain] || []).filter((method) => availableAction(snapshot, entity, method) && canRender(entity, method)));
}

function canRender(entity, method) {
  if (method === "setHvacMode") return Boolean(entity.attributes?.hvac_modes?.length);
  if (method === "setMode") return Boolean(entity.attributes?.available_modes?.length);
  if (method === "setOperationMode") return Boolean(entity.attributes?.operation_list?.length);
  if (method === "selectOption") return Boolean(entity.attributes?.options?.length);
  return true;
}
