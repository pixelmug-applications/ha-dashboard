export const ALARM_MODES = [
  { state: "armed_home", method: "armHome", icon: "mdi:home", label: "alarm.home" },
  { state: "armed_away", method: "armAway", icon: "mdi:lock", label: "alarm.away" },
  { state: "armed_night", method: "armNight", icon: "mdi:weather-night", label: "alarm.night" },
  { state: "disarmed", method: "disarm", icon: "mdi:shield-off", label: "alarm.disarmed" },
];

const STATE_LABELS = {
  disarmed: "alarm.stateDisarmed",
  armed_home: "alarm.stateArmedHome",
  armed_away: "alarm.stateArmedAway",
  armed_night: "alarm.stateArmedNight",
  armed_vacation: "alarm.stateArmedVacation",
  armed_custom_bypass: "alarm.stateArmedCustomBypass",
  arming: "alarm.stateArming",
  disarming: "alarm.stateDisarming",
  pending: "alarm.statePending",
  triggered: "alarm.stateTriggered",
};

const FALLBACKS = {
  disarmed: "Disarmed", armed_home: "Armed home", armed_away: "Armed away", armed_night: "Armed night",
  armed_vacation: "Armed vacation", armed_custom_bypass: "Armed custom bypass", arming: "Arming",
  disarming: "Disarming", pending: "Pending", triggered: "Triggered",
};

export function alarmStateLabel(entity, t) {
  const state = entity?.capabilities?.alarm?.value ?? entity?.state;
  return t?.(STATE_LABELS[state] || `state.${state}`, FALLBACKS[state] || state) || FALLBACKS[state] || state;
}

export function alarmNeedsCode(entity, method) {
  const alarm = entity?.capabilities?.alarm || {};
  return method === "disarm" ? Boolean(alarm.codeFormat) : Boolean(alarm.codeArmRequired);
}

export function alarmIcon(state) {
  return ({
    disarmed: "mdi:shield-off", armed_home: "mdi:shield-home", armed_away: "mdi:shield-lock",
    armed_night: "mdi:shield-moon", triggered: "mdi:shield-alert",
  })[state] || "mdi:shield-lock";
}

export function alarmColor(state) {
  if (state === "triggered") return "#f44336";
  if (state === "disarmed") return "#9e9e9e";
  return "#4caf50";
}
