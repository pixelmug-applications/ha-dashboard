<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const moreOpen = ref(false);
const tone = ref("");
const volume = ref("");
const duration = ref("");
const active = computed(() => props.entity.state === "on");
const toneCapability = computed(() => entityCapability(props.entity, "tone") || {});
const volumeCapability = computed(() => entityCapability(props.entity, "volume") || {});
const durationCapability = computed(() => entityCapability(props.entity, "duration") || {});
const hasMore = computed(() => Boolean(toneCapability.value.supported || volumeCapability.value.supported || durationCapability.value.supported));
const powerMethod = computed(() => active.value ? "turnOff" : "turnOn");
const canPower = computed(() => Boolean(availableAction(props.snapshot, props.entity, powerMethod.value)));
const canTurnOn = computed(() => Boolean(availableAction(props.snapshot, props.entity, "turnOn")));
const canTurnOff = computed(() => Boolean(availableAction(props.snapshot, props.entity, "turnOff")));

watch(() => toneCapability.value.options, (options) => {
  const available = Array.isArray(options) ? options : [];
  if (!available.includes(tone.value)) tone.value = available[0] ?? "";
}, { immediate: true });

function call(method, params = {}) { emit("call", method, params); }
function play() {
  const params = {};
  if (toneCapability.value.supported && tone.value) params.tone = tone.value;
  if (volumeCapability.value.supported && volume.value !== "") params.volume_level = Math.max(0, Math.min(1, Number(volume.value) / 100));
  if (durationCapability.value.supported && duration.value !== "") params.duration = Math.max(0, Number(duration.value));
  call("turnOn", params);
}
</script>

<template>
  <section class="siren-detail-control" :class="{ active }">
    <button type="button" class="siren-capsule" :aria-label="t(`action.${powerMethod}`)" :disabled="busy || !canPower || !entity.available" @click="call(powerMethod)">
      <span class="siren-thumb"><MdiIcon :icon="active ? 'mdi:volume-high' : 'mdi:volume-mute'" :size="29" /></span>
    </button>
    <button v-if="hasMore" type="button" class="siren-more-trigger" @click="moreOpen = true">{{ t('siren.moreControls') }}</button>
  </section>

  <Teleport to="body">
    <div v-if="moreOpen" class="siren-more-backdrop" @click.self="moreOpen = false">
      <section class="siren-more-dialog" role="dialog" aria-modal="true" :aria-label="t('siren.moreControls')">
        <header><button type="button" :aria-label="t('detail.close')" @click="moreOpen = false"><MdiIcon icon="mdi:close" :size="28" /></button><h2>{{ t('siren.moreControls') }}</h2></header>
        <label v-if="toneCapability.supported" class="siren-more-field"><span>{{ t('siren.tone') }}</span><select v-model="tone" :disabled="busy"><option v-for="option in toneCapability.options || []" :key="String(option)" :value="option">{{ option }}</option></select></label>
        <label v-if="volumeCapability.supported" class="siren-more-field"><span>{{ t('siren.volume') }}</span><span><input v-model="volume" type="number" min="0" max="100" step="1" inputmode="decimal" :disabled="busy" /><b>%</b></span></label>
        <label v-if="durationCapability.supported" class="siren-more-field"><span>{{ t('siren.duration') }}</span><span><input v-model="duration" type="number" min="0" step="1" inputmode="numeric" :disabled="busy" /><b>s</b></span></label>
        <div class="siren-more-actions">
          <button type="button" :title="t('action.turnOn')" :disabled="busy || !canTurnOn || !entity.available" @click="play"><MdiIcon icon="mdi:play" :size="25" /></button>
          <button type="button" :title="t('action.turnOff')" :disabled="busy || !canTurnOff || !entity.available" @click="call('turnOff')"><MdiIcon icon="mdi:stop" :size="23" /></button>
        </div>
        <button type="button" class="siren-more-close" @click="moreOpen = false">{{ t('detail.close') }}</button>
      </section>
    </div>
  </Teleport>
</template>
