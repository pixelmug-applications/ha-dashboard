<script setup>
import { computed, ref, watch } from "vue";
import { availableAction, entityCapability } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const target = ref(50);
const dial = ref(null);
const dragging = ref(false);
const stateMenu = ref(false);
const modeMenu = ref(false);
const queuedTarget = ref(null);
const requestPending = ref(false);
const desiredTarget = ref(null);

const humidity = computed(() => entityCapability(props.entity, "humidity") || {});
const modeCapability = computed(() => entityCapability(props.entity, "mode") || {});
const power = computed(() => entityCapability(props.entity, "power"));
const active = computed(() => power.value ? Boolean(power.value.value) : props.entity.state === "on");
const current = computed(() => humidity.value.current);
const mode = computed(() => String(modeCapability.value.value || ""));
const minimum = computed(() => Number(humidity.value.min ?? 0));
const maximum = computed(() => Number(humidity.value.max ?? 100));
const step = computed(() => Number(humidity.value.step) || 1);
const canHumidity = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setHumidity")));
const canTurnOn = computed(() => Boolean(availableAction(props.snapshot, props.entity, "turnOn")));
const canTurnOff = computed(() => Boolean(availableAction(props.snapshot, props.entity, "turnOff")));
const canPower = computed(() => canTurnOn.value || canTurnOff.value);
const canMode = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setMode")) && modeCapability.value.options?.length);
const progress = computed(() => {
  const ratio = (target.value - minimum.value) / Math.max(1, maximum.value - minimum.value);
  return `${Math.max(0, Math.min(75, ratio * 75))} 100`;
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

watch(() => humidity.value.value, () => {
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
    sendHumidity(value);
  }
});

function call(method, params = {}) {
  if (!props.busy && method) emit("call", method, params);
}

function adjust(direction) {
  if (!canHumidity.value || !props.entity.available) return;
  const value = Math.max(minimum.value, Math.min(maximum.value, target.value + step.value * direction));
  target.value = Number(value.toFixed(2));
  sendHumidity(target.value);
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
  if (!event.target.closest?.(".humidifier-hit-ring") || !canHumidity.value || !props.entity.available) return;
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
  sendHumidity(target.value);
}

function cancelDrag() {
  dragging.value = false;
  target.value = queuedTarget.value ?? desiredTarget.value ?? serverTarget();
}

function serverTarget() {
  return Number(humidity.value.value ?? 50);
}

function sendHumidity(value) {
  desiredTarget.value = value;
  if (props.busy || requestPending.value) {
    queuedTarget.value = value;
    return;
  }
  requestPending.value = true;
  emit("call", "setHumidity", { humidity: value });
}

function selectPower(value) {
  stateMenu.value = false;
  call(value === "on" ? "turnOn" : "turnOff");
}

function selectMode(value) {
  modeMenu.value = false;
  call("setMode", { mode: value });
}

function stateLabel(value) {
  return t(`state.${value}`);
}

function modeLabel(value) {
  if (value === "eco") return t("option.eco");
  if (value === "normal") return t("option.normal");
  return value;
}

function modeIcon(value) {
  return value === "eco" ? "mdi:leaf" : "mdi:water-percent";
}
</script>

<template>
  <section class="humidifier-detail" :class="{ active, off: !active, unavailable: !entity.available }">
    <div class="humidifier-current">
      <span>{{ t('field.currentHumidity') }}</span>
      <strong>{{ Number.isFinite(Number(current)) ? `${Number(current)}%` : '—%' }}</strong>
    </div>
    <div
      ref="dial"
      class="humidifier-dial"
      :class="{ dragging }"
      role="slider"
      tabindex="0"
      :aria-label="t('field.targetHumidity')"
      :aria-valuemin="minimum"
      :aria-valuemax="maximum"
      :aria-valuenow="target"
      :aria-disabled="!canHumidity || !entity.available"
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
        <circle class="humidifier-track" cx="160" cy="160" r="128" pathLength="100" />
        <circle class="humidifier-progress" cx="160" cy="160" r="128" pathLength="100" :stroke-dasharray="progress" />
        <circle v-if="currentPoint" class="humidifier-current-marker" :cx="currentPoint.x" :cy="currentPoint.y" r="5" />
        <circle class="humidifier-target-marker" :cx="targetPoint.x" :cy="targetPoint.y" r="10" />
        <circle class="humidifier-hit-ring" cx="160" cy="160" r="128" pathLength="100" />
      </svg>
      <div class="humidifier-target">
        <span>{{ stateLabel(active ? 'on' : 'off') }}</span>
        <strong>{{ Number(target).toFixed(0) }}<small>%</small></strong>
      </div>
      <div class="humidifier-stepper">
        <button type="button" :aria-label="t('action.decrement')" :disabled="!canHumidity || target <= minimum" @click="adjust(-1)"><MdiIcon icon="mdi:minus" :size="29" /></button>
        <button type="button" :aria-label="t('action.increment')" :disabled="!canHumidity || target >= maximum" @click="adjust(1)"><MdiIcon icon="mdi:plus" :size="29" /></button>
      </div>
    </div>
    <div class="humidifier-selectors">
      <div v-if="canPower" class="humidifier-selector">
        <button type="button" class="humidifier-selector-summary" :aria-expanded="stateMenu" :disabled="busy || !entity.available" @click="stateMenu = !stateMenu; modeMenu = false">
          <MdiIcon icon="mdi:power" :size="24" />
          <span><small>{{ t('field.state') }}</small><strong>{{ stateLabel(active ? 'on' : 'off') }}</strong></span>
        </button>
        <div v-if="stateMenu" class="humidifier-selector-menu">
          <button v-for="option in ['off', 'on']" :key="option" type="button" :class="{ selected: option === (active ? 'on' : 'off') }" :disabled="busy || (option === 'on' ? !canTurnOn : !canTurnOff)" @click="selectPower(option)"><MdiIcon icon="mdi:power" :size="22" /><span>{{ stateLabel(option) }}</span></button>
        </div>
      </div>
      <div v-if="canMode" class="humidifier-selector">
        <button type="button" class="humidifier-selector-summary" :aria-expanded="modeMenu" :disabled="busy || !entity.available" @click="modeMenu = !modeMenu; stateMenu = false">
          <MdiIcon :icon="modeIcon(mode)" :size="24" />
          <span><small>{{ t('field.mode') }}</small><strong>{{ modeLabel(mode) }}</strong></span>
        </button>
        <div v-if="modeMenu" class="humidifier-selector-menu">
          <button v-for="option in modeCapability.options" :key="option" type="button" :class="{ selected: option === mode }" :disabled="busy" @click="selectMode(option)"><MdiIcon :icon="modeIcon(option)" :size="22" /><span>{{ modeLabel(option) }}</span></button>
        </div>
      </div>
    </div>
  </section>
</template>
