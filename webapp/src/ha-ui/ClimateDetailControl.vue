<script setup>
import { computed, ref, watch } from "vue";
import { availableAction, entityCapability } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const target = ref(22);
const dial = ref(null);
const dragging = ref(false);
const modeMenu = ref(false);
const queuedTarget = ref(null);
const requestPending = ref(false);
const desiredTarget = ref(null);

const temperature = computed(() => entityCapability(props.entity, "targetTemperature") || {});
const hvac = computed(() => entityCapability(props.entity, "hvacMode") || {});
const mode = computed(() => String(hvac.value.value || props.entity.state || "off"));
const action = computed(() => String(props.entity.attributes?.hvac_action || mode.value));
const current = computed(() => temperature.value.current ?? props.entity.attributes?.current_temperature);
const unit = computed(() => temperature.value.unit || props.entity.attributes?.temperature_unit || "°C");
const minimum = computed(() => Number(temperature.value.min ?? 7));
const maximum = computed(() => Number(temperature.value.max ?? 35));
const step = computed(() => Number(temperature.value.step) || 0.5);
const canTemperature = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setTemperature")));
const canMode = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setHvacMode")) && hvac.value.options?.length);
const color = computed(() => ({ heat: "#ff6d00", cool: "#2196f3", auto: "#4caf50", heat_cool: "#4caf50", dry: "#ffc107", fan_only: "#00bcd4" })[mode.value] || "var(--state-inactive-color, #8a8a8a)");
const actionColor = computed(() => ({ heating: "#ff6d00", heat: "#ff6d00", cooling: "#2196f3", cool: "#2196f3", drying: "#ffc107", dry: "#ffc107" })[action.value] || color.value);
const progressValue = computed(() => {
  const ratio = (target.value - minimum.value) / Math.max(1, maximum.value - minimum.value);
  return Math.max(0, Math.min(75, ratio * 75));
});
const arcDash = computed(() => {
  if (mode.value === "off") return "0 100";
  if (mode.value === "cool") return `0 ${progressValue.value} ${75 - progressValue.value} 100`;
  if (["auto", "heat_cool"].includes(mode.value)) return "75 25";
  return `${progressValue.value} 100`;
});
const targetPoint = computed(() => pointOnArc(target.value));
const currentPoint = computed(() => Number.isFinite(Number(current.value)) ? pointOnArc(Number(current.value)) : null);

watch(() => props.entity.entityId, () => {
  dragging.value = false;
  queuedTarget.value = null;
  desiredTarget.value = null;
  requestPending.value = false;
  target.value = serverTarget();
}, { immediate: true });

watch(() => [temperature.value.value, temperature.value.low, temperature.value.high], () => {
  const value = serverTarget();
  if (desiredTarget.value != null && Math.abs(value - desiredTarget.value) < step.value / 2) desiredTarget.value = null;
  if (!dragging.value && desiredTarget.value == null) target.value = value;
});

watch(() => props.busy, (busy, wasBusy) => {
  if (busy || !wasBusy) return;
  requestPending.value = false;
  if (queuedTarget.value != null) {
    const value = queuedTarget.value;
    queuedTarget.value = null;
    sendTemperature(value);
  }
});

function call(method, params = {}) {
  if (!props.busy && method) emit("call", method, params);
}

function adjust(direction) {
  if (!canTemperature.value || !props.entity.available) return;
  const value = Math.max(minimum.value, Math.min(maximum.value, target.value + step.value * direction));
  target.value = Number(value.toFixed(2));
  sendTemperature(target.value);
}

function pointOnArc(value) {
  const ratio = Math.max(0, Math.min(1, (value - minimum.value) / Math.max(1, maximum.value - minimum.value)));
  const angle = (135 + ratio * 270) * Math.PI / 180;
  return { x: 160 + 128 * Math.cos(angle), y: 160 + 128 * Math.sin(angle) };
}

function targetFromPointer(event) {
  const bounds = dial.value?.getBoundingClientRect();
  if (!bounds) return;
  const x = event.clientX - bounds.left - bounds.width / 2;
  const y = event.clientY - bounds.top - bounds.height / 2;
  const angle = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  let sweep = (angle - 135 + 360) % 360;
  if (sweep > 270) sweep = sweep < 315 ? 270 : 0;
  const raw = minimum.value + sweep / 270 * (maximum.value - minimum.value);
  const snapped = minimum.value + Math.round((raw - minimum.value) / step.value) * step.value;
  target.value = Number(Math.max(minimum.value, Math.min(maximum.value, snapped)).toFixed(2));
}

function beginDrag(event) {
  if (!event.target.closest?.(".climate-hit-ring") || !canTemperature.value || !props.entity.available) return;
  event.preventDefault();
  dragging.value = true;
  dial.value?.setPointerCapture?.(event.pointerId);
  targetFromPointer(event);
}

function moveDrag(event) {
  if (!dragging.value) return;
  event.preventDefault();
  targetFromPointer(event);
}

function finishDrag(event) {
  if (!dragging.value) return;
  event.preventDefault();
  targetFromPointer(event);
  dragging.value = false;
  dial.value?.releasePointerCapture?.(event.pointerId);
  sendTemperature(target.value);
}

function cancelDrag() {
  dragging.value = false;
  target.value = queuedTarget.value ?? desiredTarget.value ?? serverTarget();
}

function serverTarget() {
  return Number(temperature.value.value ?? temperature.value.low ?? temperature.value.high ?? 22);
}

function sendTemperature(value) {
  desiredTarget.value = value;
  if (props.busy || requestPending.value) {
    queuedTarget.value = value;
    return;
  }
  requestPending.value = true;
  emit("call", "setTemperature", { temperature: value });
}

function selectMode(value) {
  modeMenu.value = false;
  call("setHvacMode", { mode: value });
}

function label(value) {
  return t(`state.${value}`);
}

function modeIcon(value) {
  return ({ auto: "mdi:thermostat-auto", heat: "mdi:fire", cool: "mdi:snowflake", off: "mdi:power", dry: "mdi:water-percent", fan_only: "mdi:fan", heat_cool: "mdi:sun-snowflake-variant" })[value] || "mdi:thermostat";
}
</script>

<template>
  <section class="climate-detail" :class="{ off: mode === 'off', unavailable: !entity.available }" :style="{ '--climate-color': color, '--climate-action-color': actionColor }">
    <div class="climate-current"><span>{{ t('field.currentTemperature') }}</span><strong>{{ Number.isFinite(Number(current)) ? `${Number(current)} ${unit}` : `— ${unit}` }}</strong></div>
    <div
      ref="dial"
      class="climate-dial"
      :class="{ dragging }"
      role="slider"
      tabindex="0"
      :aria-label="t('field.targetTemperature')"
      :aria-valuemin="minimum"
      :aria-valuemax="maximum"
      :aria-valuenow="target"
      :aria-disabled="!canTemperature || !entity.available"
      @pointerdown="beginDrag"
      @pointermove="moveDrag"
      @pointerup="finishDrag"
      @pointercancel="cancelDrag"
      @keydown.left.prevent="adjust(-1)"
      @keydown.down.prevent="adjust(-1)"
      @keydown.right.prevent="adjust(1)"
      @keydown.up.prevent="adjust(1)"
    >
      <svg viewBox="0 0 320 320" aria-hidden="true">
        <circle class="climate-track" cx="160" cy="160" r="128" pathLength="100" />
        <circle class="climate-progress" cx="160" cy="160" r="128" pathLength="100" :stroke-dasharray="arcDash" />
        <circle v-if="currentPoint" class="climate-current-marker" :cx="currentPoint.x" :cy="currentPoint.y" r="5" />
        <circle class="climate-target-marker" :cx="targetPoint.x" :cy="targetPoint.y" r="10" />
        <circle class="climate-hit-ring" cx="160" cy="160" r="128" pathLength="100" />
      </svg>
      <div class="climate-target"><span>{{ label(action) }}</span><strong>{{ Number(target).toFixed(1) }}<small>{{ unit }}</small></strong></div>
      <div class="climate-stepper">
        <button type="button" :aria-label="t('action.decrement')" :disabled="!canTemperature || target <= minimum" @click="adjust(-1)"><MdiIcon icon="mdi:minus" :size="29" /></button>
        <button type="button" :aria-label="t('action.increment')" :disabled="!canTemperature || target >= maximum" @click="adjust(1)"><MdiIcon icon="mdi:plus" :size="29" /></button>
      </div>
    </div>
    <div v-if="canMode" class="climate-mode">
      <div v-if="modeMenu" class="climate-mode-menu">
        <button v-for="option in hvac.options" :key="option" type="button" :class="{ selected: option === mode }" :disabled="busy" @click="selectMode(option)"><MdiIcon :icon="modeIcon(option)" :size="23" /><span>{{ label(option) }}</span></button>
      </div>
      <button type="button" class="climate-mode-summary" :aria-expanded="modeMenu" :disabled="busy || !entity.available" @click="modeMenu = !modeMenu"><MdiIcon :icon="modeIcon(mode)" :size="24" /><span><small>{{ t('field.mode') }}</small><strong>{{ label(mode) }}</strong></span></button>
    </div>
  </section>
</template>
