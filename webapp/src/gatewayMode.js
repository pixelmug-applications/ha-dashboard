export const LAN_GATEWAY_PREFIX = "ha";
export const EXTERNAL_GATEWAY_PREFIX = "ha.external";

export function gatewayPrefixFromSearch(search = "") {
  return new URLSearchParams(search).get("bridge") === "external"
    ? EXTERNAL_GATEWAY_PREFIX
    : LAN_GATEWAY_PREFIX;
}

export function withBridgeMode(value, mode) {
  const url = new URL(value);
  if (mode === "external") url.searchParams.set("bridge", "external");
  else url.searchParams.delete("bridge");
  return url.toString();
}

export function withMpsLaunch(value, mps = {}) {
  const url = new URL(value);
  const id = String(mps.id || "").trim();
  const version = String(mps.version || "").trim();
  if (id) url.searchParams.set("mps_id", id);
  if (version) url.searchParams.set("mps_version", version);
  return url.toString();
}
