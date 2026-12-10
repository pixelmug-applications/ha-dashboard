import {
  mdiAccountOutline, mdiAlarmLightOutline, mdiAlertOutline, mdiBellOutline,
  mdiBookmarkOutline, mdiChartLine, mdiCounter, mdiDoorClosed, mdiEyeOutline,
  mdiFan, mdiFlash, mdiFormDropdown, mdiGarage, mdiLightbulbOutline, mdiLockOutline,
  mdiMapMarkerOutline, mdiMotionSensor, mdiNumeric, mdiPowerPlugOutline,
  mdiRadiator, mdiRobotMowerOutline, mdiRobotVacuum, mdiSproutOutline, mdiValve,
  mdiSmokeDetector, mdiSpeaker, mdiThermometer, mdiToggleSwitchOutline,
  mdiWaterOutline, mdiWeatherPartlyCloudy, mdiWindowClosed, mdiWifi,
} from "@mdi/js";
import boardDisplay from "../../common/board-display.json" with { type: "json" };

const classIcons = new Map(Object.entries({
  connectivity: mdiWifi,
  current: mdiFlash,
  dew_point: mdiThermometer,
  door: mdiDoorClosed,
  energy: mdiFlash,
  garage: mdiGarage,
  garage_door: mdiGarage,
  humidity: mdiWaterOutline,
  illuminance: mdiLightbulbOutline,
  moisture: mdiWaterOutline,
  motion: mdiMotionSensor,
  outlet: mdiPowerPlugOutline,
  power: mdiFlash,
  signal_strength: mdiWifi,
  smoke: mdiSmokeDetector,
  temperature: mdiThermometer,
  voltage: mdiFlash,
  water: mdiWaterOutline,
  window: mdiWindowClosed,
}));

const domainIcons = new Map(Object.entries({
  alarm_control_panel: mdiBellOutline,
  alert: mdiAlertOutline,
  binary_sensor: mdiEyeOutline,
  climate: mdiThermometer,
  counter: mdiCounter,
  cover: mdiWindowClosed,
  device_tracker: mdiMapMarkerOutline,
  fan: mdiFan,
  humidifier: mdiWaterOutline,
  input_boolean: mdiToggleSwitchOutline,
  input_number: mdiNumeric,
  input_select: mdiFormDropdown,
  lawn_mower: mdiRobotMowerOutline,
  light: mdiLightbulbOutline,
  lock: mdiLockOutline,
  media_player: mdiSpeaker,
  number: mdiNumeric,
  person: mdiAccountOutline,
  plant: mdiSproutOutline,
  select: mdiFormDropdown,
  sensor: mdiChartLine,
  siren: mdiAlarmLightOutline,
  switch: mdiToggleSwitchOutline,
  vacuum: mdiRobotVacuum,
  valve: mdiValve,
  water_heater: mdiRadiator,
  weather: mdiWeatherPartlyCloudy,
}));

const iconTones = new Map([
  [mdiLightbulbOutline, "amber"], [mdiFlash, "amber"], [mdiWeatherPartlyCloudy, "amber"],
  [mdiThermometer, "violet"], [mdiRadiator, "violet"], [mdiSpeaker, "violet"], [mdiLockOutline, "violet"],
  [mdiFan, "teal"], [mdiValve, "teal"], [mdiWaterOutline, "teal"], [mdiMotionSensor, "teal"],
  [mdiPowerPlugOutline, "green"], [mdiToggleSwitchOutline, "green"], [mdiSproutOutline, "green"],
  [mdiAlertOutline, "red"], [mdiAlarmLightOutline, "red"], [mdiSmokeDetector, "red"], [mdiBellOutline, "red"],
]);

export function boardEntityIcon({ deviceClass, domain }) {
  if (!Object.hasOwn(boardDisplay.domains, domain)) return mdiBookmarkOutline;
  return classIcons.get(deviceClass) || domainIcons.get(domain) || mdiBookmarkOutline;
}

export function boardEntityIconTone(entity) {
  return iconTones.get(boardEntityIcon(entity)) ?? "blue";
}
