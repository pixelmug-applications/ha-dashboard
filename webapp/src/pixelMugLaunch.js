const READY_EVENTS = new Set(["MPS_IS_RUNNING"]);
const FAILED_EVENTS = new Set(["INSTALL_FAIL", "RUNNING_FAIL"]);
const LAUNCH_TIMEOUT_MS = 45000;

export function mpsConfigFromLocation(search = globalThis.location?.search || "") {
  const params = new URLSearchParams(search);
  return {
    id: clean(params.get("mps_id")),
    version: clean(params.get("mps_version")),
  };
}

export async function installPixelMugApp(webapp, config, onPhase = () => {}) {
  if (!config.id || !config.version) throw new Error("The bot has not configured an MPS ID and version.");
  onPhase("finding");
  const devices = await webapp.getDevices();
  const device = devices.find(isPixelMugS1);
  if (!device) throw new Error("Bind a PixelMugS1 to this chat before opening the dashboard.");

  onPhase("requesting", device);
  await webapp.subscribeDeviceEvents(device);
  const waitForReady = createReadyWaiter(webapp, device, onPhase);
  let response;
  try {
    response = await webapp.callDevice(device, {
      method: "talMpyExecOneScript",
      params: { id: config.id, version: config.version },
    });
  } catch (error) {
    waitForReady.cancel();
    throw error;
  }

  const code = mpyExecReturnCode(response);
  if (code === 264) {
    waitForReady.cancel();
    onPhase("ready", device);
    return { device, code };
  }
  if ([260, 261, 262].includes(code)) onPhase("preparing", device);
  else if ([263, 265].includes(code)) onPhase("switching", device);
  else {
    waitForReady.cancel();
    throw new Error(`PixelMug could not start the MPS app (code ${Number.isFinite(code) ? code : "unknown"}).`);
  }

  await waitForReady.promise;
  onPhase("ready", device);
  return { device, code };
}

function createReadyWaiter(webapp, target, onPhase) {
  const targetKey = deviceKey(target);
  const errors = [];
  let settled = false;
  let timer;
  let resolvePromise;
  let rejectPromise;
  const promise = new Promise((resolve, reject) => {
    resolvePromise = resolve;
    rejectPromise = reject;
    timer = globalThis.setTimeout(() => finish(reject, new Error("Timed out waiting for the PixelMug app to start.")), LAUNCH_TIMEOUT_MS);
  });
  const finish = (handler, value) => {
    if (settled) return;
    settled = true;
    globalThis.clearTimeout(timer);
    handler(value);
  };
  webapp.onDeviceEvent(({ payload }) => {
    if (settled || (payload?.device && deviceKey(payload.device) !== targetKey)) return;
    for (const item of payload?.events || []) {
      const name = item.method || item.name;
      const value = String(item.params?.value || "");
      if (name === "mpyVmError") {
        errors.push(value);
        finish(rejectPromise, new Error(installFailure("INSTALL_FAIL", errors)));
        continue;
      }
      if (name !== "mpyVmEvent" || !value) continue;
      if (value === "INSTALL_START" || value === "INSTALL_SUCCESS") onPhase("preparing", target);
      else if (READY_EVENTS.has(value)) finish(resolvePromise, value);
      else if (FAILED_EVENTS.has(value)) finish(rejectPromise, new Error(installFailure(value, errors)));
    }
  });
  return { promise, cancel: () => finish(() => {}, undefined) };
}

function installFailure(event, errors) {
  const code = errors.join(" ").match(/INSTALL_ERROR:([-+]?\d+)/)?.[1];
  if (event === "RUNNING_FAIL") return "The PixelMug app was installed but failed to run.";
  return `The PixelMug app installation failed${code ? ` (code ${code})` : ""}.`;
}

function mpyExecReturnCode(response) {
  const result = response?.result;
  const value = typeof result === "object" && result !== null
    ? result.value ?? result.return
    : result ?? response?.value ?? response?.return;
  const code = Number(value);
  return Number.isFinite(code) ? code : Number(response?.code);
}

function isPixelMugS1(device) {
  const raw = device?.raw;
  return [device?.talId, device?.deviceTalId, raw?.talId, raw?.device?.talId, raw?.slot?.talId]
    .filter(Boolean)
    .some((value) => value === "PixelMugS1");
}

function deviceKey(device) {
  return String(device?.deviceId || device?.raw?.device?.id || device?.slotId || device?.raw?.slot?.id || `${device?.talId || "device"}:${device?.slot || ""}`);
}

function clean(value) {
  const result = String(value || "").trim();
  return ["null", "undefined", "YOUR_MPS_ID"].includes(result) ? "" : result;
}
