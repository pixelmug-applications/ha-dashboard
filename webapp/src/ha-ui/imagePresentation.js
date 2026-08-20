export function imageUpdatedAt(entity) {
  const candidate = entity.capabilities?.image?.updatedAt || entity.state;
  const parsed = new Date(candidate);
  if (!Number.isNaN(parsed.getTime())) return parsed;
  const fallback = new Date(entity.lastUpdated);
  return Number.isNaN(fallback.getTime()) ? undefined : fallback;
}

export function imageRelativeTime(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable");
  const updated = imageUpdatedAt(entity);
  if (!updated) return t("state.unknown");
  const seconds = Math.max(0, Math.floor((now - updated.getTime()) / 1000));
  if (seconds < 2) return t("image.justNow");
  if (seconds < 60) return t("image.secondsAgo", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return t("image.minuteAgo");
  if (minutes < 60) return t("image.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return t("image.hourAgo");
  if (hours < 24) return t("image.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days === 1 ? t("image.dayAgo") : t("image.daysAgo", { count: days });
}

export function formatImageUpdatedAt(entity, locale = globalThis.JeeWeb?.Language || "en-US") {
  const updated = imageUpdatedAt(entity);
  return updated ? new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(updated) : "";
}
