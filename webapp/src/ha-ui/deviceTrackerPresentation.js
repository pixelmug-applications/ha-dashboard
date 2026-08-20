const ZONE_COLORS = ["#4b6fd8", "#70c6b4", "#a35ee8", "#ed7ead", "#ff7043", "#42a5f5"];

export function deviceTrackerState(entity, t, state = entity?.state) {
  const value = String(state ?? "unknown");
  if (value === "home") return t?.("state.home", "Home") || "Home";
  if (value === "not_home") return t?.("state.not_home", "Away") || "Away";
  if (value === "unknown" || value === "unavailable") return t?.(`state.${value}`, value) || value;
  return value;
}

export function deviceTrackerIcon(entity, state = entity?.state) {
  const sourceType = entity?.capabilities?.location?.sourceType || entity?.attributes?.source_type;
  if (sourceType === "router") return state === "home" ? "mdi:lan-connect" : "mdi:lan-disconnect";
  if (["bluetooth", "bluetooth_le"].includes(sourceType)) return state === "home" ? "mdi:bluetooth-connect" : "mdi:bluetooth";
  return state === "not_home" ? "mdi:account-arrow-right" : "mdi:account";
}

export function deviceTrackerColor(entity, state = entity?.state) {
  if (entity?.available === false || ["unknown", "unavailable", null, undefined].includes(state)) return "var(--state-unavailable-color, #9e9e9e)";
  if (state === "home") return "#4caf50";
  if (state === "not_home") return "var(--state-inactive-color, #9e9e9e)";
  return zoneColor(String(state));
}

export function deviceTrackerActive(entity) {
  return entity?.available !== false && !["not_home", "unknown", "unavailable", null, undefined].includes(entity?.state);
}

export function zoneColor(state) {
  let hash = 0;
  for (const character of String(state)) hash = ((hash << 5) - hash + character.codePointAt(0)) | 0;
  return ZONE_COLORS[Math.abs(hash) % ZONE_COLORS.length];
}
