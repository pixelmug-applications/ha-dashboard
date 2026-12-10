export function normalizeDashboardSettings(value = {}) {
  return {
    carouselMode: value.carouselMode === "manual" ? "manual" : "auto",
    carouselInterval: [10, 20, 30, 60].includes(Number(value.carouselInterval)) ? Number(value.carouselInterval) : 60,
    soundEnabled: value.soundEnabled !== false,
    soundVolume: Number.isInteger(value.soundVolume) ? Math.min(100, Math.max(0, value.soundVolume)) : 100,
  };
}
