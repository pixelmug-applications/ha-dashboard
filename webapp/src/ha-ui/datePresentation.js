export function parseLocalDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function formatDateValue(value, locale = globalThis.JeeWeb?.Language || "en-US") {
  const date = parseLocalDate(value);
  return date ? new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric" }).format(date) : String(value || "");
}

export function dateRelativeTime(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable", "Unavailable");
  const timestamp = new Date(entity.lastUpdated).getTime();
  if (!Number.isFinite(timestamp)) return t("detail.current");
  const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (seconds < 2) return t("date.justNow");
  if (seconds < 60) return t("date.secondsAgo", { count: seconds });
  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return t("date.minuteAgo");
  if (minutes < 60) return t("date.minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours === 1) return t("date.hourAgo");
  if (hours < 24) return t("date.hoursAgo", { count: hours });
  const days = Math.floor(hours / 24);
  return days === 1 ? t("date.dayAgo") : t("date.daysAgo", { count: days });
}
