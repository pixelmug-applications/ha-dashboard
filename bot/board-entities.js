import display from "../common/board-display.json" with { type: "json" };
import { pixelMugDeviceClass, pixelMugEntityName } from "../common/board-entity.js";

export function sensorDisplayPrecision(registry) {
  const options = registry?.options?.sensor;
  return options?.display_precision ?? options?.suggested_display_precision;
}

export function isBoardEntity(entity) {
  const registry = entity?.registry;
  const rule = display.domains[entity?.domain];
  return Boolean(entity?.entityId && rule?.enabled &&
    (!rule.deviceClasses || rule.deviceClasses.includes(pixelMugDeviceClass(entity))) && !registry?.hidden_by &&
    registry?.entity_category !== "diagnostic" && !["backup", "hassio"].includes(registry?.platform));
}

export function boardFields(domain) {
  return display.domains[domain]?.fields ?? display.defaultFields;
}

export function boardIconSlot(domain, deviceClass, state) {
  const { slots, fallback } = display.iconAtlas;
  const icon = Object.hasOwn(display.domains, domain) ? display.domains[domain].icon : undefined;
  const stateIcon = icon?.byState && Object.hasOwn(icon.byState, state) ? icon.byState[state] : undefined;
  const classIcon = icon?.byDeviceClass && Object.hasOwn(icon.byDeviceClass, deviceClass) ? icon.byDeviceClass[deviceClass] : undefined;
  for (const key of [stateIcon, classIcon, icon?.default, fallback]) {
    if (Object.hasOwn(slots, key) && Number.isInteger(slots[key]) && slots[key] >= 0 && slots[key] < 512) return slots[key];
  }
  return 0;
}

export function optionalBoardFields(domain) {
  return boardFields(domain).filter(field => field.path !== "state" && !field.alwaysShow).map(field => field.path);
}

export function boardEntities(entities) {
  return entities.filter(isBoardEntity).map(entity => ({
    entityId: entity.entityId,
    domain: entity.domain,
    name: pixelMugEntityName(entity),
    deviceClass: pixelMugDeviceClass(entity),
    optionalFields: optionalBoardFields(entity.domain),
  }));
}
