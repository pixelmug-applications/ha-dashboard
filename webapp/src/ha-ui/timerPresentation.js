export function durationSeconds(value) {
  if (typeof value === "number" && Number.isFinite(value)) return Math.max(0, Math.floor(value));
  const match = /^(?:(\d+):)?(\d{1,2}):(\d{1,2})$/.exec(String(value || ""));
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

export function splitDuration(value) {
  const seconds = durationSeconds(value);
  return { hours: Math.floor(seconds / 3600), minutes: Math.floor(seconds % 3600 / 60), seconds: seconds % 60 };
}

export function timerRemainingSeconds(entity, now = Date.now()) {
  const timer = entity.capabilities?.timer || {};
  if (entity.state === "active" && timer.finishesAt) {
    const finish = new Date(timer.finishesAt).getTime();
    if (Number.isFinite(finish)) return Math.max(0, Math.ceil((finish - now) / 1000));
  }
  return durationSeconds(timer.remaining ?? timer.duration);
}

export function formatTimerDuration(seconds) {
  const value = Math.max(0, Math.floor(Number(seconds) || 0));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(value % 3600 / 60);
  const remainder = value % 60;
  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`
    : `${minutes}:${String(remainder).padStart(2, "0")}`;
}

export function timerDisplay(entity, t, now = Date.now()) {
  if (!entity.available) return t("state.unavailable", "Unavailable");
  if (entity.state === "idle") return t("timer.idle");
  const remaining = formatTimerDuration(timerRemainingSeconds(entity, now));
  return entity.state === "paused" ? `${remaining} (${t("timer.paused")})` : remaining;
}
