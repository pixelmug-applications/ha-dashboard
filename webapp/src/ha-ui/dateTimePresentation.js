export function parseDateTimeValue(value) {
  const date = new Date(String(value || ""));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function formatDateTimeValue(value, locale = globalThis.JeeWeb?.Language || "en-US") {
  const date = parseDateTimeValue(value);
  return date ? new Intl.DateTimeFormat(locale, {
    year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit",
  }).format(date) : String(value || "");
}

export function dateTimeRelativeValue(value, locale = globalThis.JeeWeb?.Language || "en-US", now = Date.now()) {
  const date = parseDateTimeValue(value);
  if (!date) return String(value || "");
  const delta = date.getTime() - now;
  const absolute = Math.abs(delta);
  let unit = "minute";
  let divisor = 60_000;
  if (absolute >= 86_400_000) { unit = "day"; divisor = 86_400_000; }
  else if (absolute >= 3_600_000) { unit = "hour"; divisor = 3_600_000; }
  const amount = Math.round(delta / divisor);
  const text = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(amount, unit);
  return text.charAt(0).toLocaleUpperCase(locale) + text.slice(1);
}
