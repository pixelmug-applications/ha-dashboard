<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const media = computed(() => entityCapability(props.entity, "media") || {});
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
function call(method, params = {}) { emit("call", method, params); }
function setVolume() { if (canSetVolume.value) call("setVolume", { level: volume.value }); }
</script>

<template>
  <section class="media-player-detail-control">
    <div class="media-player-artwork">
      <img v-if="media.image" :src="media.image" alt="" />
      <MdiIcon v-else icon="mdi:music-note" :size="30" />
    </div>
    <div class="media-player-track">
      <strong>{{ media.title || entity.name || entity.entityId }}</strong>
      <span v-if="media.artist">{{ media.artist }}</span>
    </div>
    <button v-if="playbackMethod" type="button" class="media-player-playback" :title="t(`action.${playbackMethod}`)" :disabled="busy || !entity.available" @click="call(playbackMethod)">
      <MdiIcon :icon="playing ? 'mdi:pause' : 'mdi:play'" :size="28" />
    </button>
    <div v-if="volumeCapability.supported" class="media-player-volume">
      <MdiIcon icon="mdi:volume-high" :size="20" />
      <input v-model.number="volume" type="range" :min="volumeCapability.min ?? 0" :max="volumeCapability.max ?? 1" step=".01" :disabled="busy || !canSetVolume || !entity.available" :aria-label="t('field.volume')" @change="setVolume" />
    </div>
    <button v-if="powerMethod" type="button" class="media-player-detail-power" :title="t(`action.${powerMethod}`)" :disabled="busy || !entity.available" @click="call(powerMethod)">
      <MdiIcon icon="mdi:power" :size="28" />
    </button>
  </section>
</template>
