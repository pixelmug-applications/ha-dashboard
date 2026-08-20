<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const volumeCapability = computed(() => entityCapability(props.entity, "volume") || {});
const volume = ref(0);
const playing = computed(() => props.entity.state === "playing");
const playbackMethod = computed(() => playing.value
  ? (has("pause") ? "pause" : undefined)
  : (has("play") ? "play" : undefined));
const powerMethod = computed(() => props.entity.state === "off"
  ? (has("turnOn") ? "turnOn" : undefined)
  : (has("turnOff") ? "turnOff" : undefined));
const canSetVolume = computed(() => Boolean(volumeCapability.value.supported && has("setVolume")));

watch(() => volumeCapability.value.value, (value) => {
  const next = Number(value);
  volume.value = Number.isFinite(next) ? next : 0;
}, { immediate: true });

function has(method) { return Boolean(availableAction(props.snapshot, props.entity, method)); }
function setVolume() { if (canSetVolume.value) emit("call", "setVolume", { level: volume.value }); }
</script>

<template>
  <button v-if="powerMethod" type="button" class="media-player-card-power" :title="t(`action.${powerMethod}`)" @click.stop="$emit('call', powerMethod, {})">
    <MdiIcon icon="mdi:power" :size="24" />
  </button>
  <div class="media-player-card-controls">
    <input v-model.number="volume" type="range" :min="volumeCapability.min ?? 0" :max="volumeCapability.max ?? 1" step=".01" :disabled="!canSetVolume" :aria-label="t('field.volume')" @click.stop @pointerdown.stop @change="setVolume" />
    <button v-if="playbackMethod" type="button" :title="t(`action.${playbackMethod}`)" @click.stop="$emit('call', playbackMethod, {})">
      <MdiIcon :icon="playing ? 'mdi:pause' : 'mdi:play'" :size="25" />
    </button>
  </div>
</template>
