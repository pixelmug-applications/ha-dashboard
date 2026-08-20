<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const mode = ref("position");
const position = ref(0);
const tiltPosition = ref(0);
const dragging = ref();

const positionCapability = computed(() => entityCapability(props.entity, "position") || {});
const tiltCapability = computed(() => entityCapability(props.entity, "tilt") || {});
const has = (method) => Boolean(availableAction(props.snapshot, props.entity, method));
const canPosition = computed(() => has("setPosition"));
const canTiltPosition = computed(() => has("setTiltPosition"));
const hasPositionMode = computed(() => canPosition.value || canTiltPosition.value);
const hasCommandMode = computed(() => ["open", "close", "stop", "openTilt", "closeTilt", "stopTilt"].some(has));
const stopMethod = computed(() => has("stop") ? "stop" : has("stopTilt") ? "stopTilt" : undefined);
const presets = [0, 25, 75, 100];

watch(() => [props.entity.entityId, props.entity.capabilities], sync, { immediate: true, deep: true });

function sync() {
  position.value = clamp(Number(positionCapability.value.value) || 0);
  tiltPosition.value = clamp(Number(tiltCapability.value.value) || 0);
  if (!hasPositionMode.value) mode.value = "commands";
}
function call(method, params = {}) { emit("call", method, params); }
function setPreset(method, value) {
  if (method === "setPosition") position.value = value;
  else tiltPosition.value = value;
  call(method, { position: value });
}
function updateFromPointer(event, kind) {
  const bounds = event.currentTarget.getBoundingClientRect();
  const value = clamp(Math.round((bounds.bottom - event.clientY) / bounds.height * 100));
  if (kind === "position") position.value = value;
  else tiltPosition.value = value;
}
function startDrag(event, kind) {
  if (props.busy || (kind === "position" ? !canPosition.value : !canTiltPosition.value)) return;
  dragging.value = kind;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  updateFromPointer(event, kind);
}
function moveDrag(event, kind) { if (dragging.value === kind) updateFromPointer(event, kind); }
function finishDrag(event, kind) {
  if (dragging.value !== kind) return;
  updateFromPointer(event, kind);
  dragging.value = undefined;
  setPreset(kind === "position" ? "setPosition" : "setTiltPosition", kind === "position" ? position.value : tiltPosition.value);
}
function clamp(value) { return Math.min(100, Math.max(0, value)); }
</script>

<template>
  <section class="cover-detail-control">
    <div v-if="mode === 'position' && hasPositionMode" class="cover-visual-controls" :class="{ single: !(canPosition && canTiltPosition) }">
      <div v-if="canPosition" class="cover-vertical-slider position" :style="{ '--cover-position': `${position}%` }" role="slider" :aria-label="t('field.position')" :aria-valuenow="position" aria-valuemin="0" aria-valuemax="100" tabindex="0" @pointerdown.prevent="startDrag($event, 'position')" @pointermove.prevent="moveDrag($event, 'position')" @pointerup.prevent="finishDrag($event, 'position')" @pointercancel="dragging = undefined"><i></i></div>
      <div v-if="canTiltPosition" class="cover-vertical-slider tilt" :style="{ '--cover-position': `${tiltPosition}%` }" role="slider" :aria-label="t('action.setTiltPosition')" :aria-valuenow="tiltPosition" aria-valuemin="0" aria-valuemax="100" tabindex="0" @pointerdown.prevent="startDrag($event, 'tilt')" @pointermove.prevent="moveDrag($event, 'tilt')" @pointerup.prevent="finishDrag($event, 'tilt')" @pointercancel="dragging = undefined"><i></i></div>
    </div>

    <div v-else-if="hasCommandMode" class="cover-direction-pad">
      <button v-if="has('open')" class="cover-open" type="button" :title="t('action.open')" :disabled="busy" @click="call('open')"><MdiIcon icon="mdi:arrow-up" :size="24" /></button>
      <button v-if="has('openTilt')" class="cover-tilt-open" type="button" :title="t('action.openTilt')" :disabled="busy" @click="call('openTilt')"><MdiIcon icon="mdi:arrow-bottom-left" :size="22" /></button>
      <button v-if="stopMethod" class="cover-stop" type="button" :title="t(`action.${stopMethod}`)" :disabled="busy" @click="call(stopMethod)"><MdiIcon icon="mdi:stop" :size="18" /></button>
      <button v-if="has('closeTilt')" class="cover-tilt-close" type="button" :title="t('action.closeTilt')" :disabled="busy" @click="call('closeTilt')"><MdiIcon icon="mdi:arrow-top-right" :size="22" /></button>
      <button v-if="has('close')" class="cover-close" type="button" :title="t('action.close')" :disabled="busy" @click="call('close')"><MdiIcon icon="mdi:arrow-down" :size="24" /></button>
    </div>

    <nav v-if="hasPositionMode && hasCommandMode" class="cover-mode-bar">
      <button type="button" :class="{ active: mode === 'position' }" :title="t('field.position')" @click="mode = 'position'"><MdiIcon icon="mdi:menu" :size="22" /></button>
      <button type="button" :class="{ active: mode === 'commands' }" :title="t('detail.controls')" @click="mode = 'commands'"><MdiIcon icon="mdi:swap-vertical" :size="22" /></button>
    </nav>

    <div v-if="canPosition" class="cover-preset-group"><span>{{ t('field.position') }}</span><div><button v-for="preset in presets" :key="preset" type="button" :class="{ active: position === preset }" :disabled="busy" @click="setPreset('setPosition', preset)">{{ preset }}%</button></div></div>
    <div v-if="canTiltPosition" class="cover-preset-group"><span>{{ t('action.setTiltPosition') }}</span><div><button v-for="preset in presets" :key="preset" type="button" :class="{ active: tiltPosition === preset }" :disabled="busy" @click="setPreset('setTiltPosition', preset)">{{ preset }}%</button></div></div>
  </section>
</template>
