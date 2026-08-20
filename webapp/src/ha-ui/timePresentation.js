export function parseTimeValue(value) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(String(value || ""));
  if (!match) return undefined;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3] || 0);
  if (hour > 23 || minute > 59 || second > 59) return undefined;
  return { hour, minute, second };
}

export function formatTimeValue(value, locale = globalThis.JeeWeb?.Language || "en-US") {
  const time = parseTimeValue(value);
  if (!time) return String(value || "");
  const date = new Date(2000, 0, 1, time.hour, time.minute, time.second);
  return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(date);
}
