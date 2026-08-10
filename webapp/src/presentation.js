export function domainGlyph(domain) {
  return ({ light: "☀", switch: "⏻", sensor: "◉", binary_sensor: "◆", climate: "❄", cover: "▤", lock: "▣", fan: "✣", media_player: "▶", camera: "◉", person: "●", device_tracker: "⌖", automation: "↯", scene: "✦", script: "▷", vacuum: "◌", weather: "☁", update: "⇧", alarm_control_panel: "⚠", button: "●" })[domain] || "◇";
}

export function groupGlyph(group) {
  return group.icon ? "⌂" : String(group.name || "?").slice(0, 1).toUpperCase();
}

export function relativeTime(value, t) {
  const delta = Date.now() - new Date(value).getTime();
  if (!value || !Number.isFinite(delta)) return t("detail.current");
  const minutes = Math.floor(delta / 60000);
  if (minutes < 1) return t("detail.justNow");
  if (minutes < 60) return t("detail.minutesAgo", { count: minutes });
  if (minutes < 1440) return t("detail.hoursAgo", { count: Math.floor(minutes / 60) });
  return t("detail.daysAgo", { count: Math.floor(minutes / 1440) });
}

export function rgbToHex(rgb) {
  return `#${rgb.slice(0, 3).map((value) => Math.max(0, Math.min(255, Math.round(Number(value) || 0))).toString(16).padStart(2, "0")).join("")}`;
}

export function hexToRgb(hex) {
  return [1, 3, 5].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
}

export function formatValue(value) {
  return typeof value === "object" ? JSON.stringify(value) : String(value ?? "—");
}
