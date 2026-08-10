<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityPowerAction } from "../../model.js";
import { hexToRgb, rgbToHex } from "../presentation.js";
import MdiIcon from "./MdiIcon.vue";
import { openNativeColorPicker } from "./colorPicker.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const mode = ref("brightness");
const brightness = ref(50);
const color = ref("#ffb36b");
const colorInput = ref();
const kelvin = ref(4000);
const colorPresets = ["#ff8200", "#ffbc84", "#ffe1cc", "#fffdf5", "#73a7ff", "#c77cf2", "#ee83df", "#ff6958"];
const temperaturePresets = [2200, 2700, 3500, 4500, 6500];

const powerMethod = computed(() => entityPowerAction(props.snapshot, props.entity));
const canBrightness = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setBrightness")));
const canColor = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setColor")));
const canTemperature = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setColorTemperature")));
const minKelvin = computed(() => Number(props.entity.attributes?.min_color_temp_kelvin) || 2000);
const maxKelvin = computed(() => Number(props.entity.attributes?.max_color_temp_kelvin) || 6500);
const level = computed(() => mode.value === "temperature"
  ? ((kelvin.value - minKelvin.value) / Math.max(1, maxKelvin.value - minKelvin.value)) * 100
  : brightness.value);
const fillColor = computed(() => mode.value === "temperature" ? "#ffb34d" : color.value);

watch(() => [props.entity.entityId, props.entity.state, props.entity.attributes], sync, { immediate: true, deep: true });

function sync() {
  const attributes = props.entity.attributes || {};
  brightness.value = Math.max(1, Math.round((Number(attributes.brightness) || 128) / 255 * 100));
  color.value = rgbToHex(attributes.rgb_color || [255, 179, 107]);
  kelvin.value = Number(attributes.color_temp_kelvin) || 4000;
}
function call(method, params = {}) { emit("call", method, params); }
function applyLevel() {
  if (mode.value === "temperature") call("setColorTemperature", { kelvin: kelvin.value });
  else call("setBrightness", { percent: brightness.value });
}
function applyColor(value) {
  color.value = value; mode.value = "color";
  call("setColor", { rgb_color: hexToRgb(value) });
}
function openColorPicker() { openNativeColorPicker(colorInput.value); }
function applyTemperature(value) {
  kelvin.value = Math.min(maxKelvin.value, Math.max(minKelvin.value, value)); mode.value = "temperature";
  call("setColorTemperature", { kelvin: kelvin.value });
}
</script>

<template>
  <section class="light-detail-control" :style="{ '--light-level': `${level}%`, '--light-color': fillColor }">
    <div v-if="canBrightness || (mode === 'temperature' && canTemperature)" class="light-vertical-control">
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
      <button type="button" class="light-custom-color" :title="t('field.color')" :aria-label="t('field.color')" :disabled="busy" @click="openColorPicker"><MdiIcon icon="mdi:palette" :size="23" /></button>
      <input ref="colorInput" class="color-picker-input" :value="color" type="color" :disabled="busy" tabindex="-1" aria-hidden="true" @input="color = $event.target.value" @change="applyColor($event.target.value)" />
    </div>
    <div v-else-if="mode === 'temperature' && canTemperature" class="light-presets temperature-presets">
      <button v-for="preset in temperaturePresets" :key="preset" type="button" :style="{ '--preset-kelvin': preset }" :aria-label="`${preset} K`" :disabled="busy" @click="applyTemperature(preset)"><span>{{ preset }}</span></button>
    </div>
  </section>
</template>
