import { formatDateValue } from "./datePresentation.js";
import { formatDateTimeValue } from "./dateTimePresentation.js";

const TEMPORAL_CLASSES = new Set(["date", "timestamp", "uptime"]);
const FIXED_PRECISION_CLASSES = new Set(["energy", "energy_storage", "reactive_energy", "monetary"]);

export function sensorMeasurement(entity) {
  return entity?.capabilities?.measurement || {};
}

export function sensorModel(entity) {
  const measurement = sensorMeasurement(entity);
  const deviceClass = measurement.deviceClass ?? entity?.attributes?.device_class;
  const stateClass = measurement.stateClass ?? entity?.attributes?.state_class;
  if (TEMPORAL_CLASSES.has(deviceClass)) return "temporal";
  if (["measurement", "measurement_angle", "total", "total_increasing"].includes(stateClass)) return stateClass;
  const value = measurement.value ?? entity?.state;
  return value !== "" && Number.isFinite(Number(value)) ? "numeric" : "state";
}

export function sensorValueParts(entity, locale = "en-US", t, now = Date.now()) {
  if (!entity?.available || ["unknown", "unavailable", null, undefined].includes(entity?.state)) {
    return { value: t?.(`state.${entity?.state || "unknown"}`, entity?.state || "Unknown") || entity?.state || "Unknown", unit: "" };
  }
  const measurement = sensorMeasurement(entity);
  const value = measurement.value ?? entity.state;
  const deviceClass = measurement.deviceClass ?? entity.attributes?.device_class;
  const unit = measurement.unit ?? entity.attributes?.unit_of_measurement ?? "";
  if (deviceClass === "date") return { value: formatDateValue(value, locale), unit: "" };
  if (deviceClass === "timestamp") return { value: formatDateTimeValue(value, locale), unit: "" };
  if (deviceClass === "uptime") return { value: uptimeLabel(value, locale, t, now), unit: "" };
  if (!Number.isFinite(Number(value))) return { value: t?.(`state.${value}`, value) || String(value), unit };
  const explicitPrecision = measurement.suggestedDisplayPrecision ?? entity.attributes?.suggested_display_precision;
  const precision = Number.isInteger(Number(explicitPrecision))
    ? Math.max(0, Math.min(6, Number(explicitPrecision)))
    : FIXED_PRECISION_CLASSES.has(deviceClass) ? 2 : decimalPlaces(value);
  return {
    value: new Intl.NumberFormat(locale, { minimumFractionDigits: precision, maximumFractionDigits: precision }).format(Number(value)),
    unit,
  };
}

export function formatSensorValue(entity, locale = "en-US", t, now = Date.now()) {
  const parts = sensorValueParts(entity, locale, t, now);
  return parts.unit ? `${parts.value} ${parts.unit}` : parts.value;
}

export function buildSensorSeries(entity, states = [], statistics = []) {
  const model = sensorModel(entity);
  const raw = states.map((item) => ({
    time: toDate(item.last_changed || item.last_updated || seconds(item.lc ?? item.lu)),
    state: Number(item.state ?? item.s),
  })).filter((item) => !Number.isNaN(item.time.getTime()) && Number.isFinite(item.state));
  const stats = statistics.map((item) => ({
    time: toDate(item.start), min: number(item.min), mean: number(item.mean), max: number(item.max),
    sum: number(item.sum), state: number(item.state),
  })).filter((item) => !Number.isNaN(item.time.getTime()));

  if (["measurement", "measurement_angle"].includes(model) && stats.length) {
    return stats.map((item) => ({ ...item, value: item.mean ?? item.state ?? item.min ?? item.max })).filter(validPoint);
  }
  if (["total", "total_increasing"].includes(model) && stats.length) {
    return stats.map((item, index) => {
      const value = item.sum ?? item.state ?? item.mean;
      const previous = index ? (stats[index - 1].sum ?? stats[index - 1].state ?? stats[index - 1].mean) : value;
      return { ...item, value, change: value != null && previous != null ? value - previous : undefined };
    }).filter(validPoint);
  }
  if (model === "total_increasing" && raw.length) {
    let sum = 0;
    return raw.map((item, index) => {
      const change = index ? (item.state >= raw[index - 1].state ? item.state - raw[index - 1].state : Math.max(0, item.state)) : 0;
      sum += change;
      return { ...item, value: sum, sum, change };
    });
  }
  return raw.map((item) => ({ ...item, value: item.state }));
}

export function sensorStateChanges(states = []) {
  return states.map((item) => ({
    state: String(item.state ?? item.s ?? "unknown"),
    time: toDate(item.last_changed || item.last_updated || seconds(item.lc ?? item.lu)),
  })).filter((item) => !Number.isNaN(item.time.getTime()))
    .filter((item, index, items) => index === 0 || item.state !== items[index - 1].state);
}

function uptimeLabel(value, locale, t, now) {
  const started = new Date(value).getTime();
  if (!Number.isFinite(started)) return String(value);
  const secondsValue = Math.max(0, Math.floor((now - started) / 1000));
  if (secondsValue < 60) return t?.("sensor.runningSeconds", { count: secondsValue }) || `${secondsValue} seconds`;
  const minutes = Math.floor(secondsValue / 60);
  if (minutes < 60) return t?.("sensor.runningMinutes", { count: minutes }) || `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t?.("sensor.runningHours", { count: hours }) || `${hours} hours`;
  const days = Math.floor(hours / 24);
  return t?.("sensor.runningDays", { count: days }) || new Intl.RelativeTimeFormat(locale, { numeric: "always" }).format(-days, "day");
}

function decimalPlaces(value) {
  const text = String(value);
  const fraction = text.includes(".") ? text.split(".")[1].replace(/0+$/, "") : "";
  return Math.min(3, fraction.length);
}
function validPoint(item) { return Number.isFinite(item.value); }
function number(value) { return value == null || value === "" || !Number.isFinite(Number(value)) ? undefined : Number(value); }
function seconds(value) { return value == null ? undefined : Number(value) * 1000; }
function toDate(value) {
  if (typeof value === "string") return new Date(value);
  const numeric = Number(value);
  return new Date(Number.isFinite(numeric) && Math.abs(numeric) < 1e12 ? numeric * 1000 : numeric);
}
