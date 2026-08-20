<script setup>
import { computed, ref, watch } from "vue";
import { availableAction, entityCapability } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({
  entity: { type: Object, required: true },
  snapshot: { type: Object, required: true },
  busy: Boolean,
});
const emit = defineEmits(["call"]);
const { t } = useI18n();
const mode = ref("position");
const position = ref(0);
const dragging = ref(false);
const presets = [0, 25, 75, 100];

const capability = computed(() => entityCapability(props.entity, "position") || {});
const canPosition = computed(() => Boolean(availableAction(props.snapshot, props.entity, "setPosition")));
const hasCommands = computed(() => ["open", "stop", "close"].some(has));

watch(() => [props.entity.entityId, props.entity.capabilities], () => {
  if (!dragging.value) position.value = clamp(Number(capability.value.value) || 0);
  if (!canPosition.value) mode.value = "commands";
}, { immediate: true, deep: true });

function has(method) { return Boolean(availableAction(props.snapshot, props.entity, method)); }
function call(method, params = {}) { if (!props.busy) emit("call", method, params); }
function applyPosition(value) {
  position.value = clamp(value);
  call("setPosition", { position: position.value });
}
function updateFromPointer(event) {
  const bounds = event.currentTarget.getBoundingClientRect();
  position.value = clamp(Math.round((bounds.bottom - event.clientY) / bounds.height * 100));
}
function startDrag(event) {
  if (props.busy || !canPosition.value) return;
  dragging.value = true;
  event.currentTarget.setPointerCapture?.(event.pointerId);
  updateFromPointer(event);
}
function moveDrag(event) { if (dragging.value) updateFromPointer(event); }
function finishDrag(event) {
  if (!dragging.value) return;
  updateFromPointer(event);
  dragging.value = false;
  applyPosition(position.value);
}
function keyPosition(event) {
  if (!canPosition.value || props.busy) return;
  const delta = event.key === "ArrowUp" ? 5 : event.key === "ArrowDown" ? -5 : 0;
  if (!delta) return;
  event.preventDefault();
  applyPosition(position.value + delta);
}
function clamp(value) { return Math.min(100, Math.max(0, value)); }
</script>

<template>
  <section class="valve-detail" :class="{ unavailable: !entity.available }" :style="{ '--valve-position': `${position}%` }">
    <div v-if="mode === 'position' && canPosition" class="valve-position-control">
      <div
        class="valve-vertical-slider"
        role="slider"
        :aria-label="t('field.position')"
        :aria-valuenow="position"
        aria-valuemin="0"
        aria-valuemax="100"
        tabindex="0"
        @keydown="keyPosition"
        @pointerdown.prevent="startDrag"
        @pointermove.prevent="moveDrag"
        @pointerup.prevent="finishDrag"
        @pointercancel="dragging = false"
      ><i></i></div>
    </div>

    <div v-else class="valve-command-pad">
      <button v-if="has('open')" type="button" :title="t('action.open')" :disabled="busy || !entity.available" @click="call('open')"><MdiIcon icon="mdi:arrow-up" :size="28" /><span>{{ t('action.open') }}</span></button>
      <button v-if="has('stop')" type="button" :title="t('action.stop')" :disabled="busy || !entity.available" @click="call('stop')"><MdiIcon icon="mdi:stop" :size="24" /><span>{{ t('action.stop') }}</span></button>
      <button v-if="has('close')" type="button" :title="t('action.close')" :disabled="busy || !entity.available" @click="call('close')"><MdiIcon icon="mdi:arrow-down" :size="28" /><span>{{ t('action.close') }}</span></button>
    </div>

    <nav v-if="canPosition && hasCommands" class="valve-mode-bar">
      <button type="button" :class="{ active: mode === 'position' }" :title="t('field.position')" @click="mode = 'position'"><MdiIcon icon="mdi:menu" :size="27" /></button>
      <button type="button" :class="{ active: mode === 'commands' }" :title="t('detail.controls')" @click="mode = 'commands'"><MdiIcon icon="mdi:swap-vertical" :size="25" /></button>
    </nav>

    <div v-if="canPosition" class="valve-presets">
      <button v-for="preset in presets" :key="preset" type="button" :class="{ active: position === preset }" :disabled="busy || !entity.available" @click="applyPosition(preset)">{{ preset }}%</button>
    </div>
  </section>
</template>
