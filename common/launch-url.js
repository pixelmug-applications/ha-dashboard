export function withMpsLaunch(value, mps = {}) {
  const url = new URL(value);
  const id = String(mps.id || "").trim();
  const version = String(mps.version || "").trim();
  if (id) url.searchParams.set("mps_id", id);
  if (version) url.searchParams.set("mps_version", version);
  return url.toString();
}

export function mpsConfigFromLocation(search = globalThis.location?.search || "") {
  const params = new URLSearchParams(search);
  return {
    id: clean(params.get("mps_id")),
    version: clean(params.get("mps_version")),
  };
}

function clean(value) {
  const result = String(value || "").trim();
  return ["null", "undefined", "YOUR_MPS_ID"].includes(result) ? "" : result;
}
