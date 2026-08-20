<script setup>
import { computed, ref, watch } from "vue";
import { availableAction, entityCapability } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const target = ref(50);
const modeMenu = ref(false);
const dial = ref(null);
const dragging = ref(false);
const queuedTarget = ref(null);
const requestPending = ref(false);
const desiredTarget = ref(null);
const temperature = computed(() => entityCapability(props.entity, "targetTemperature") || {});
const operation = computed(() => entityCapability(props.entity, "operationMode") || {});
const mode = computed(() => String(operation.value.value || props.entity.state || "off"));
const current = computed(() => temperature.value.current);
const unit = computed(() => props.entity.attributes?.temperature_unit || "°C");
const minimum = computed(() => Number(temperature.value.min ?? 35));
const maximum = computed(() => Number(temperature.value.max ?? 75));
const step = computed(() => Number(temperature.value.step) || 1);
const active = computed(() => mode.value !== "off");
const canTemperature = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setTemperature")));
const canMode = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setOperationMode")) && operation.value.options?.length);
const progress = computed(() => {
  const ratio = (target.value - minimum.value) / Math.max(1, maximum.value - minimum.value);
  return `${Math.max(0, Math.min(75, ratio * 75))} 100`;
});
const targetPoint = computed(() => pointOnArc(target.value));
const currentPoint = computed(() => Number.isFinite(Number(current.value)) ? pointOnArc(Number(current.value)) : null);
const color = computed(() => mode.value === "eco" ? "#4caf50" : mode.value === "boost" ? "#ffc107" : "var(--state-inactive-color, #8a8a8a)");

watch(() => props.entity.entityId, () => {
  dragging.value = false;
  queuedTarget.value = null;
  desiredTarget.value = null;
  requestPending.value = false;
  target.value = serverTarget();
}, { immediate: true });

watch(() => temperature.value.value, () => {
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
  if (!event.target.closest?.(".heater-hit-ring") || !canTemperature.value || !props.entity.available) return;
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
  return Number(temperature.value.value ?? 50);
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
  call("setOperationMode", { mode: value });
}

function modeLabel(value) {
  if (value === "eco") return t("option.eco");
  if (value === "boost") return t("option.boost");
  if (value === "off") return t("state.off");
  return value;
}

function modeIcon(value) {
  return value === "eco" ? "mdi:leaf" : value === "off" ? "mdi:power" : "mdi:circle-medium";
}

function displayTemperature(value) {
  return Number.isFinite(Number(value)) ? `${Number(value).toFixed(0)} ${unit.value}` : `— ${unit.value}`;
}
</script>

<template>
  <section class="water-heater-detail" :class="{ active, off: !active, unavailable: !entity.available }" :style="{ '--heater-color': color }">
    <div class="water-heater-current">
      <span>{{ t('field.currentTemperature') }}</span>
      <strong>{{ displayTemperature(current) }}</strong>
    </div>
    <div
      ref="dial"
      class="water-heater-dial"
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
        <circle class="heater-track" cx="160" cy="160" r="128" pathLength="100" />
        <circle class="heater-progress" cx="160" cy="160" r="128" pathLength="100" :stroke-dasharray="progress" />
        <circle v-if="currentPoint" class="heater-current-marker" :cx="currentPoint.x" :cy="currentPoint.y" r="5" />
        <circle class="heater-target-marker" :cx="targetPoint.x" :cy="targetPoint.y" r="10" />
        <circle class="heater-hit-ring" cx="160" cy="160" r="128" pathLength="100" />
      </svg>
      <div class="water-heater-target">
        <span>{{ t('field.target') }}</span>
        <strong>{{ Number(target).toFixed(1) }}<small>{{ unit }}</small></strong>
      </div>
      <div class="water-heater-stepper">
        <button type="button" :aria-label="t('action.decrement')" :disabled="!canTemperature || target <= minimum" @click="adjust(-1)"><MdiIcon icon="mdi:minus" :size="29" /></button>
        <button type="button" :aria-label="t('action.increment')" :disabled="!canTemperature || target >= maximum" @click="adjust(1)"><MdiIcon icon="mdi:plus" :size="29" /></button>
      </div>
    </div>
    <div v-if="canMode" class="water-heater-mode">
      <div v-if="modeMenu" class="water-heater-mode-menu">
        <button v-for="option in operation.options" :key="option" type="button" :class="{ selected: option === mode }" :disabled="busy" @click="selectMode(option)">
          <MdiIcon :icon="modeIcon(option)" :size="23" />
          <span>{{ modeLabel(option) }}</span>
        </button>
      </div>
      <button type="button" class="water-heater-mode-summary" :aria-expanded="modeMenu" :disabled="busy || !entity.available" @click="modeMenu = !modeMenu">
        <MdiIcon :icon="modeIcon(mode)" :size="24" />
        <span><small>{{ t('field.mode') }}</small><strong>{{ modeLabel(mode) }}</strong></span>
      </button>
    </div>
  </section>
</template>
