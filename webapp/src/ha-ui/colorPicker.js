export function openNativeColorPicker(input) {
  if (!input) return false;
  if (typeof input.showPicker === "function") {
    try {
      input.showPicker();
      return true;
    } catch {
      // Older or restricted WebViews may expose showPicker but reject it.
    }
  }
  try {
    input.click();
    return true;
  } catch {
    return false;
  }
}
