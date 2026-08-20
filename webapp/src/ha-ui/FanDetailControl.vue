<script setup>
import { computed, ref, watch } from "vue";
import { availableAction, entityCapability, entityPowerAction } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const percentage = ref(0);
const oscillationMenu = ref(false);
const dragging = ref(false);
const speed = computed(() => entityCapability(props.entity, "percentage") || {});
const oscillation = computed(() => entityCapability(props.entity, "oscillation") || {});
const active = computed(() => props.entity.state === "on" && percentage.value > 0);
const canSpeed = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setPercentage")));
const canOscillate = computed(() => Boolean(availableAction(props.snapshot, props.entity, "oscillate")));
const powerMethod = computed(() => entityPowerAction(props.snapshot, props.entity));

watch(() => [props.entity.entityId, speed.value.value], () => {
  if (!dragging.value) percentage.value = clamp(Number(speed.value.value) || 0);
}, { immediate: true });

function call(method, params = {}) { if (!props.busy && method) emit("call", method, params); }
function setPercentage(value) { percentage.value = clamp(value); call("setPercentage", { percentage: percentage.value }); }
function updateFromPointer(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  percentage.value = clamp(Math.round((bounds.bottom - event.clientY) / bounds.height * 100));
}
function startDrag(event) {
  if (props.busy || !canSpeed.value) return;
  dragging.value = true;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  updateFromPointer(event);
}
function moveDrag(event) { if (dragging.value) updateFromPointer(event); }
function finishDrag(event) {
  if (!dragging.value) return;
  updateFromPointer(event);
  dragging.value = false;
  setPercentage(percentage.value);
}
function keySpeed(event) {
  const step = Number(speed.value.step || 10);
  const delta = event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
  if (!delta || props.busy || !canSpeed.value) return;
  event.preventDefault();
  setPercentage(percentage.value + delta);
}
function setOscillating(value) { oscillationMenu.value = false; call("oscillate", { oscillating: value }); }
function clamp(value) { return Math.min(100, Math.max(0, value)); }
</script>

<template>
  <section class="fan-detail" :class="{ active, unavailable: !entity.available }" :style="{ '--fan-percentage': `${percentage}%` }">
    <div class="fan-speed-control"><div class="fan-vertical-slider" role="slider" :aria-label="t('field.speed')" :aria-valuenow="percentage" aria-valuemin="0" aria-valuemax="100" tabindex="0" @keydown="keySpeed" @pointerdown.prevent="startDrag" @pointermove.prevent="moveDrag" @pointerup.prevent="finishDrag" @pointercancel="dragging = false"><i></i></div></div>
    <button v-if="powerMethod" type="button" class="fan-power" :aria-label="t(`action.${powerMethod}`)" :title="t(`action.${powerMethod}`)" :disabled="busy || !entity.available" @click="call(powerMethod)"><MdiIcon icon="mdi:power" :size="30" /></button>
    <div v-if="canOscillate" class="fan-oscillation">
      <div v-if="oscillationMenu" class="fan-oscillation-menu">
        <button type="button" :class="{ selected: oscillation.value === true }" :disabled="busy" @click="setOscillating(true)"><MdiIcon icon="mdi:sync" :size="22" /><span>{{ t('option.yes') }}</span></button>
        <button type="button" :class="{ selected: oscillation.value === false }" :disabled="busy" @click="setOscillating(false)"><MdiIcon icon="mdi:sync-off" :size="22" /><span>{{ t('option.no') }}</span></button>
      </div>
      <button type="button" class="fan-oscillation-summary" :aria-expanded="oscillationMenu" :disabled="busy || !entity.available" @click="oscillationMenu = !oscillationMenu"><MdiIcon icon="mdi:sync" :size="24" /><span><small>{{ t('field.oscillating') }}</small><strong>{{ t(oscillation.value ? 'option.yes' : 'option.no') }}</strong></span></button>
    </div>
  </section>
</template>
