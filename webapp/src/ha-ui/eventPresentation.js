export function eventOccurredAt(entity) {
  return entity.capabilities?.event?.occurredAt || entity.state;
}

export function eventType(entity) {
  return entity.capabilities?.event?.value || entity.attributes?.event_type || "unknown";
}

export function eventRelativeTime(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable", "Unavailable");
  const value = eventOccurredAt(entity);
  if (!value || value === "unknown" || value === "unavailable") return t(`state.${value || "unknown"}`, value || "Unknown");
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return t("state.unknown", "Unknown");
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 2) return t("event.justNow");
  if (seconds < 60) return t("event.secondsAgo", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return t("event.minuteAgo");
  if (minutes < 60) return t("event.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return t("event.hourAgo");
  if (hours < 24) return t("event.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days === 1 ? t("event.dayAgo") : t("event.daysAgo", { count: days });
}
