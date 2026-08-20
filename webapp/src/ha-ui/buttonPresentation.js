function lastPressedValue(entity) {
  return entity.capabilities?.action?.lastTriggered || entity.state || entity.lastUpdated;
}

export function buttonRelativeTime(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable", "Unavailable");
  const value = lastPressedValue(entity);
  if (!value || value === "unknown" || value === "unavailable") return t(`state.${value || "unknown"}`, value || "Unknown");
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return t("state.unknown", "Unknown");
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 2) return t("button.justNow");
  if (seconds < 60) return t("button.secondsAgo", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return t("button.minuteAgo");
  if (minutes < 60) return t("button.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return t("button.hourAgo");
  if (hours < 24) return t("button.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days === 1 ? t("button.dayAgo") : t("button.daysAgo", { count: days });
}
