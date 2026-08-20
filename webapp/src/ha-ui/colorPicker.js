export function hsvToRgb(hue, saturation, value) {
  const h = ((Number(hue) % 360) + 360) % 360;
  const s = clamp(Number(saturation), 0, 100) / 100;
  const v = clamp(Number(value), 0, 100) / 100;
  const chroma = v * s;
  const section = h / 60;
  const x = chroma * (1 - Math.abs(section % 2 - 1));
  const [red, green, blue] = section < 1 ? [chroma, x, 0]
    : section < 2 ? [x, chroma, 0]
      : section < 3 ? [0, chroma, x]
        : section < 4 ? [0, x, chroma]
          : section < 5 ? [x, 0, chroma]
            : [chroma, 0, x];
  const match = v - chroma;
  return [red, green, blue].map((channel) => Math.round((channel + match) * 255));
}

export function rgbToHsv(rgb) {
  const [red, green, blue] = rgb.slice(0, 3).map((channel) => clamp(Number(channel), 0, 255) / 255);
  const maximum = Math.max(red, green, blue);
  const minimum = Math.min(red, green, blue);
  const delta = maximum - minimum;
  let hue = 0;
  if (delta && maximum === red) hue = 60 * (((green - blue) / delta) % 6);
  else if (delta && maximum === green) hue = 60 * ((blue - red) / delta + 2);
  else if (delta) hue = 60 * ((red - green) / delta + 4);
  return {
    hue: Math.round((hue + 360) % 360),
    saturation: maximum ? Math.round(delta / maximum * 100) : 0,
    value: Math.round(maximum * 100),
  };
}

export function kelvinToRgb(kelvin) {
  const temperature = clamp(Number(kelvin), 1000, 40000) / 100;
  const red = temperature <= 66 ? 255 : 329.698727446 * ((temperature - 60) ** -0.1332047592);
  const green = temperature <= 66
    ? 99.4708025861 * Math.log(temperature) - 161.1195681661
    : 288.1221695283 * ((temperature - 60) ** -0.0755148492);
  const blue = temperature >= 66 ? 255 : temperature <= 19 ? 0 : 138.5177312231 * Math.log(temperature - 10) - 305.044792731;
  return [red, green, blue].map((channel) => Math.round(clamp(channel, 0, 255)));
}

export function resolveLightControlMode({ current, previousColorMode, colorMode, active, canColor, canTemperature }) {
  if (!active) return "brightness";
  if (!colorMode || colorMode === previousColorMode) return current;
  if (colorMode === "color_temp" && canTemperature) return "temperature";
  if (["hs", "xy", "rgb", "rgbw", "rgbww"].includes(colorMode) && canColor) return "color";
  return current;
}

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}
