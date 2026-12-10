export const BOARD_SHORT_NAME_LIMIT = 5;

export function normalizeBoardShortName(value) {
  return String(value ?? "").toUpperCase().replace(/[^A-Z0-9-]/g, "")
    .slice(0, BOARD_SHORT_NAME_LIMIT);
}

export function suggestBoardShortName(name, entityId) {
  return normalizeBoardShortName(name) ||
    normalizeBoardShortName(entityId?.split(".").slice(1).join(".")) || "HASS";
}

// HA registry names are entity-only; friendly_name may include the device name.
export function pixelMugEntityName(entity, snapshot = {}) {
  const registry = entity.registry || (snapshot.registries?.entities || []).find(item => item.entity_id === entity.entityId) || {};
  const custom = clean(registry.name);
  if (custom) return custom.slice(0, 48);
  const original = clean(registry.original_name);
  if (original) return original.slice(0, 48);
  const device = entity.device || (snapshot.registries?.devices || []).find(item => (item.id || item.device_id) === entity.deviceId);
  let name = clean(entity.name) || clean(entity.attributes?.friendly_name);
  const prefixes = [...new Set([device?.name_by_user, device?.name].map(clean).filter(Boolean))].sort((a, b) => b.length - a.length);
  for (const prefix of prefixes) {
    if (name === prefix) { name = ""; break; }
    if (!name.startsWith(prefix)) continue;
    const suffix = name.slice(prefix.length);
    if (/^(?:\s+|\s*[-:·]\s*)/.test(suffix)) {
      name = suffix.replace(/^(?:\s*[-:·]\s*|\s+)/, "").trim();
      break;
    }
  }
  return (name || clean(entity.objectId) || clean(entity.entityId).split(".").slice(1).join(".").replaceAll("_", " ") || clean(entity.entityId) || "Entity").slice(0, 48);
}
function clean(value) { return typeof value === "string" ? value.trim() : ""; }

export function pixelMugDeviceClass(entity) {
  return String(entity?.deviceClass ?? entity?.attributes?.device_class ?? entity?.registry?.device_class ?? "").trim().toLowerCase();
}
