const STATE_KEYS = {
  battery: ["low", "normal"], cold: ["cold", "normal"], connectivity: ["connected", "disconnected"],
  door: ["open", "closed"], garage_door: ["open", "closed"], gas: ["gasDetected", "clear"],
  heat: ["hot", "normal"], light: ["lightDetected", "noLight"], lock: ["unlocked", "locked"],
  moisture: ["wet", "dry"], motion: ["detected", "clear"], moving: ["moving", "stopped"],
  occupancy: ["occupied", "clear"], opening: ["open", "closed"], plug: ["pluggedIn", "unplugged"],
  power: ["powerDetected", "noPower"], presence: ["present", "away"], problem: ["problem", "ok"],
  running: ["running", "notRunning"], safety: ["unsafe", "safe"], smoke: ["smokeDetected", "clear"],
  sound: ["soundDetected", "clear"], tamper: ["tampering", "clear"], vibration: ["vibrationDetected", "clear"],
  window: ["open", "closed"],
};
const FALLBACKS = {
  low: "Low", normal: "Normal", cold: "Cold", connected: "Connected", disconnected: "Disconnected", open: "Open", closed: "Closed",
  gasDetected: "Gas detected", clear: "Clear", hot: "Hot", lightDetected: "Light detected", noLight: "No light", unlocked: "Unlocked", locked: "Locked",
  wet: "Wet", dry: "Dry", detected: "Detected", moving: "Moving", stopped: "Stopped", occupied: "Occupied", pluggedIn: "Plugged in", unplugged: "Unplugged",
  powerDetected: "Power detected", noPower: "No power", present: "Present", away: "Away", problem: "Problem", ok: "OK", running: "Running", notRunning: "Not running",
  unsafe: "Unsafe", safe: "Safe", smokeDetected: "Smoke detected", soundDetected: "Sound detected", tampering: "Tampering", vibrationDetected: "Vibration detected",
  on: "On", off: "Off", unknown: "Unknown", unavailable: "Unavailable",
};
export function binarySensorActive(entity, state = entity?.state) {
  const value = entity?.capabilities?.binaryState?.value;
  return state === entity?.state && typeof value === "boolean" ? value : state === "on";
}
export function binarySensorState(entity, t, state = entity?.state) {
  if (state === "unknown" || state === "unavailable") return t?.(`state.${state}`, FALLBACKS[state]) || FALLBACKS[state];
  const active = binarySensorActive(entity, state);
  const deviceClass = entity?.capabilities?.binaryState?.deviceClass || entity?.attributes?.device_class;
  const key = STATE_KEYS[deviceClass]?.[active ? 0 : 1] || (active ? "on" : "off");
  return t?.(`binarySensor.${key}`, FALLBACKS[key]) || FALLBACKS[key];
}
export function binarySensorColor(entity, state = entity?.state) {
  if (!binarySensorActive(entity, state)) return "var(--state-inactive-color, #9e9e9e)";
  const deviceClass = entity?.capabilities?.binaryState?.deviceClass || entity?.attributes?.device_class;
  return ["smoke", "gas", "carbon_monoxide", "moisture", "problem", "safety"].includes(deviceClass) ? "#f44336" : "#ffc107";
}
