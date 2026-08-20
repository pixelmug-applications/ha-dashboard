export function numberRelativeTime(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable", "Unavailable");
  const timestamp = new Date(entity.lastUpdated).getTime();
  if (!Number.isFinite(timestamp)) return t("detail.current");
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 2) return t("number.justNow");
  if (seconds < 60) return t("number.secondsAgo", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return t("number.minuteAgo");
  if (minutes < 60) return t("number.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return t("number.hourAgo");
  if (hours < 24) return t("number.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days === 1 ? t("number.dayAgo") : t("number.daysAgo", { count: days });
}

export function formatNumberValue(entity, locale = globalThis.JeeWeb?.Language || "en-US", valueOverride) {
  const capability = entity.capabilities?.value || {};
  const rawValue = valueOverride ?? capability.value ?? entity.state;
  const value = Number(rawValue);
  const formatted = Number.isFinite(value)
    ? new Intl.NumberFormat(locale, { maximumFractionDigits: 6 }).format(value)
    : String(rawValue ?? "");
  const unit = capability.unit ?? entity.attributes?.unit_of_measurement ?? "";
  return unit ? `${formatted} ${unit}` : formatted;
}

export function numberHistoryTimeRange(points, loadedAt = Date.now(), hours = 24) {
  const end = Number.isFinite(loadedAt) ? loadedAt : Date.now();
  const requestedStart = end - Math.max(1, Number(hours) || 24) * 3600000;
  const timestamps = points.map((item) => item.time instanceof Date ? item.time.getTime() : Number(item.time)).filter(Number.isFinite);
  const first = timestamps.length ? Math.min(...timestamps) : requestedStart;
  let start = Math.max(requestedStart, first);
  if (end - start < 60000) start = Math.max(requestedStart, end - 60000);
  return { start, end, span: Math.max(1, end - start) };
}
