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
