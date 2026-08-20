<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability, entityPowerAction } from "../../model.js";
import { hexToRgb, rgbToHex } from "../presentation.js";
import { resolveEntityAppearance } from "./entityAppearance.js";
import MdiIcon from "./MdiIcon.vue";
import { hsvToRgb, kelvinToRgb, resolveLightControlMode, rgbToHsv } from "./colorPicker.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const mode = ref("brightness");
const brightness = ref(50);
const color = ref("#ffb36b");
const kelvin = ref(4000);
const customPickerOpen = ref(false);
const pickingColor = ref(false);
const hue = ref(30);
const saturation = ref(55);
const colorValue = ref(100);
const adjustingLevel = ref(false);
let syncedEntityId;
let lastColorMode;
const colorPresets = ["#ff8200", "#ffbc84", "#ffe1cc", "#fffdf5", "#73a7ff", "#c77cf2", "#ee83df", "#ff6958"];
const temperaturePresets = [2200, 2700, 3500, 4500, 6500];

const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const powerMethod = computed(() => entityPowerAction(props.snapshot, props.entity));
const brightnessCapability = computed(() => entityCapability(props.entity, "brightness") || {});
const colorCapability = computed(() => entityCapability(props.entity, "color") || {});
const temperatureCapability = computed(() => entityCapability(props.entity, "colorTemperature") || {});
const canBrightness = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setBrightness")));
const canColor = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setColor")));
const canTemperature = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setColorTemperature")));
const minKelvin = computed(() => Number(temperatureCapability.value.min) || 2000);
const maxKelvin = computed(() => Number(temperatureCapability.value.max) || 6500);
const level = computed(() => mode.value === "temperature"
  ? ((kelvin.value - minKelvin.value) / Math.max(1, maxKelvin.value - minKelvin.value)) * 100
  : brightness.value);
const customColor = computed(() => rgbToHex(hsvToRgb(hue.value, saturation.value, colorValue.value)));
const fillColor = computed(() => mode.value === "temperature" ? rgbToHex(kelvinToRgb(kelvin.value)) : color.value);

watch(() => [props.entity.entityId, props.entity.state, props.entity.attributes?.color_mode, props.entity.capabilities], sync, { immediate: true, deep: true });

function sync() {
  const colorMode = props.entity.attributes?.color_mode;
  if (syncedEntityId !== props.entity.entityId) {
    syncedEntityId = props.entity.entityId;
    lastColorMode = undefined;
    mode.value = "brightness";
  }
  mode.value = resolveLightControlMode({
    current: mode.value,
    previousColorMode: lastColorMode,
    colorMode,
    active: appearance.value.active,
    canColor: canColor.value,
    canTemperature: canTemperature.value,
  });
  lastColorMode = colorMode;
  brightness.value = Math.max(1, Number(brightnessCapability.value.value) || 50);
  const resolvedColor = colorCapability.value.value;
  const rgb = Array.isArray(resolvedColor) && resolvedColor.length >= 3 ? resolvedColor : hexToRgb(color.value);
  color.value = rgbToHex(rgb);
  if (!pickingColor.value) syncPicker(rgb);
  kelvin.value = Number(temperatureCapability.value.value) || 4000;
}
function call(method, params = {}) { emit("call", method, params); }
function applyLevel() {
  if (mode.value === "temperature") call("setColorTemperature", { kelvin: kelvin.value });
  else call("setBrightness", { percent: brightness.value });
}
function updateLevelFromPointer(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const ratio = clamp((bounds.bottom - event.clientY) / bounds.height, 0, 1);
  if (mode.value === "temperature") kelvin.value = Math.round((minKelvin.value + ratio * (maxKelvin.value - minKelvin.value)) / 50) * 50;
  else brightness.value = Math.max(1, Math.round(ratio * 100));
}
function startLevel(event) {
  if (props.busy || (mode.value === "temperature" ? !canTemperature.value : !canBrightness.value)) return;
  adjustingLevel.value = true;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  updateLevelFromPointer(event);
}
function moveLevel(event) { if (adjustingLevel.value) updateLevelFromPointer(event); }
function finishLevel(event) {
  if (!adjustingLevel.value) return;
  updateLevelFromPointer(event);
  adjustingLevel.value = false;
  applyLevel();
}
function applyColor(value) {
  color.value = value; mode.value = "color";
  call("setColor", { rgb_color: hexToRgb(value) });
}
function toggleColorPicker() {
  customPickerOpen.value = !customPickerOpen.value;
  if (customPickerOpen.value) syncPicker(hexToRgb(color.value));
}
function syncPicker(rgb) {
  const hsv = rgbToHsv(rgb);
  hue.value = hsv.hue;
  saturation.value = hsv.saturation;
  colorValue.value = hsv.value;
}
function updateSpectrum(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  saturation.value = clamp((event.clientX - bounds.left) / bounds.width * 100, 0, 100);
  colorValue.value = clamp((bounds.bottom - event.clientY) / bounds.height * 100, 0, 100);
  color.value = customColor.value;
}
function startSpectrum(event) {
  pickingColor.value = true;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  updateSpectrum(event);
}
function moveSpectrum(event) { if (pickingColor.value) updateSpectrum(event); }
function finishSpectrum(event) {
  if (!pickingColor.value) return;
  updateSpectrum(event);
  pickingColor.value = false;
  applyColor(customColor.value);
}
function updateHue() { color.value = customColor.value; }
function finishHue() { applyColor(customColor.value); }
function applyTemperature(value) {
  kelvin.value = Math.min(maxKelvin.value, Math.max(minKelvin.value, value)); mode.value = "temperature";
  call("setColorTemperature", { kelvin: kelvin.value });
}
function clamp(value, minimum, maximum) { return Math.min(maximum, Math.max(minimum, value)); }
</script>

<template>
  <section class="light-detail-control" :class="{ active: appearance.active }" :style="{ '--light-level': `${level}%`, '--light-color': fillColor }">
    <div v-if="canBrightness || (mode === 'temperature' && canTemperature)" class="light-vertical-control" @pointerdown.prevent="startLevel" @pointermove.prevent="moveLevel" @pointerup.prevent="finishLevel" @pointercancel="adjustingLevel = false">
      <input v-if="mode === 'temperature'" v-model.number="kelvin" type="range" :min="minKelvin" :max="maxKelvin" step="50" :disabled="busy" :aria-label="t('action.setColorTemperature')" @change="applyLevel" />
      <input v-else v-model.number="brightness" type="range" min="1" max="100" :disabled="busy || !canBrightness" :aria-label="t('field.brightness')" @change="applyLevel" />
      <span></span>
    </div>

    <nav class="light-mode-bar">
      <button v-if="powerMethod" type="button" :title="t(`action.${powerMethod}`)" :disabled="busy" @click="call(powerMethod)"><MdiIcon icon="mdi:power" :size="24" /></button>
      <i></i>
      <button v-if="canBrightness" type="button" :class="{ active: mode === 'brightness' }" :title="t('field.brightness')" @click="mode = 'brightness'"><MdiIcon icon="mdi:brightness-6" :size="24" /></button>
      <button v-if="canColor" type="button" :class="{ active: mode === 'color' }" :title="t('field.color')" @click="mode = 'color'"><span class="color-wheel"></span></button>
      <button v-if="canTemperature" type="button" :class="{ active: mode === 'temperature' }" :title="t('action.setColorTemperature')" @click="mode = 'temperature'"><span class="temperature-wheel"></span></button>
    </nav>

    <div v-if="mode === 'color' && canColor" class="light-presets">
      <button v-for="preset in colorPresets" :key="preset" type="button" :style="{ background: preset }" :aria-label="`${t('field.color')} ${preset}`" :disabled="busy" @click="applyColor(preset)"></button>
      <button type="button" class="light-custom-color" :class="{ active: customPickerOpen }" :title="t('field.color')" :aria-label="t('field.color')" :aria-expanded="customPickerOpen" :disabled="busy" @click="toggleColorPicker"><MdiIcon icon="mdi:palette" :size="23" /></button>
      <section v-if="customPickerOpen" class="light-color-picker" :style="{ '--picker-hue': `${hue}`, '--picker-saturation': `${saturation}%`, '--picker-value': `${100 - colorValue}%`, '--picker-color': customColor }">
        <div class="color-spectrum" role="slider" :aria-label="t('field.color')" tabindex="0" @pointerdown.prevent="startSpectrum" @pointermove.prevent="moveSpectrum" @pointerup.prevent="finishSpectrum" @pointercancel="pickingColor = false"><i></i></div>
        <label class="color-hue"><span class="color-preview"></span><input v-model.number="hue" type="range" min="0" max="359" :disabled="busy" :aria-label="t('field.color')" @input="updateHue" @change="finishHue" /></label>
      </section>
    </div>
    <div v-else-if="mode === 'temperature' && canTemperature" class="light-presets temperature-presets">
      <button v-for="preset in temperaturePresets" :key="preset" type="button" :style="{ '--preset-kelvin': preset }" :aria-label="`${preset} K`" :disabled="busy" @click="applyTemperature(preset)"><span>{{ preset }}</span></button>
    </div>
  </section>
</template>
