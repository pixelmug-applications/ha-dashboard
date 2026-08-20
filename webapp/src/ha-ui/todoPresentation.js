export function extractTodoItems(result, entityId) {
  const candidates = [
    result?.response?.[entityId],
    result?.service_response?.[entityId],
    result?.[entityId],
    result?.response,
    result,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate?.items)) return candidate.items;
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}

export function todoItemCompleted(item) {
  return item?.status === "completed";
}

export function formatTodoDue(item, locale = globalThis.JeeWeb?.Language || "en-US", now = new Date()) {
  const value = item?.due_datetime || item?.due;
  if (!value) return "";
  const includesTime = Boolean(item.due_datetime || String(value).includes("T"));
  const date = new Date(includesTime ? value : `${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dueDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((dueDay - today) / 86400000);
  if (days === 0) return locale === "zh-CN" ? "今天" : "Today";
  if (days === 1) return locale === "zh-CN" ? "明天" : "Tomorrow";
  return new Intl.DateTimeFormat(locale, includesTime
    ? { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }
    : { month: "short", day: "numeric" }).format(date);
}
