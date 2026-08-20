const WEATHER_ICONS = {
  "clear-night": "mdi:weather-night",
  cloudy: "mdi:weather-cloudy",
  fog: "mdi:weather-fog",
  hail: "mdi:weather-hail",
  lightning: "mdi:weather-lightning",
  "lightning-rainy": "mdi:weather-lightning-rainy",
  partlycloudy: "mdi:weather-partly-cloudy",
  pouring: "mdi:weather-pouring",
  rainy: "mdi:weather-rainy",
  snowy: "mdi:weather-snowy",
  "snowy-rainy": "mdi:weather-snowy-rainy",
  sunny: "mdi:weather-sunny",
  windy: "mdi:weather-windy",
  "windy-variant": "mdi:weather-windy-variant",
  exceptional: "mdi:alert-circle-outline",
};

export function weatherIcon(condition) {
  return WEATHER_ICONS[condition] || "mdi:weather-partly-cloudy";
}

export function weatherColor(condition) {
  if (["sunny", "partlycloudy"].includes(condition)) return "#fbc02d";
  if (["lightning", "lightning-rainy", "exceptional"].includes(condition)) return "#ff9800";
  if (["rainy", "pouring", "hail", "snowy", "snowy-rainy"].includes(condition)) return "#4b86b4";
  return "#607d8b";
}

export function extractForecast(result, entityId) {
  const candidates = [
    result?.response?.[entityId],
    result?.service_response?.[entityId],
    result?.[entityId],
    result?.response,
    result,
  ];
  for (const candidate of candidates) {
    if (Array.isArray(candidate?.forecast)) return candidate.forecast;
    if (Array.isArray(candidate)) return candidate;
  }
  return [];
}
