<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityPowerAction, stateDisplay } from "../../model.js";
import EntityIcon from "../ha-ui/EntityIcon.vue";
import TileFeature from "../ha-ui/TileFeature.vue";
import MediaPlayerCardControl from "../ha-ui/MediaPlayerCardControl.vue";
import AlarmControlPanelCardControl from "../ha-ui/AlarmControlPanelCardControl.vue";
import TimerValue from "../ha-ui/TimerValue.vue";
import { entitySecondaryInfo, resolveEntityAppearance } from "../ha-ui/entityAppearance.js";
import { formatSensorValue } from "../ha-ui/sensorPresentation.js";
import { formatNumberValue } from "../ha-ui/numberPresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, loadCameraSnapshot: { type: Function, required: true }, pixelMugSelected: Boolean, pixelMugBusy: Boolean });
const emit = defineEmits(["open", "call", "pixelmug"]);
const { t, locale } = useI18n();
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const powerMethod = computed(() => entityPowerAction(props.snapshot, props.entity));
const component = computed(() => props.entity.presentation?.component || props.snapshot.contracts?.[props.entity.domain]?.presentation?.component || props.entity.domain);
const counterValue = computed(() => props.entity.available === false ? stateDisplay(props.entity, t) : String(props.entity.state ?? ""));
const secondary = computed(() => component.value === "sensor"
  ? formatSensorValue(props.entity, locale.value, t)
  : component.value === "geo_location"
    ? formatSensorValue(props.entity, locale.value, t)
  : component.value === "number"
    ? formatNumberValue(props.entity, locale.value)
    : component.value === "counter"
      ? counterValue.value
    : entitySecondaryInfo(props.entity, t, stateDisplay, component.value));
const iconMethod = computed(() => component.value === "button" && availableAction(props.snapshot, props.entity, "press") ? "press" : ["media_player", "remote", "siren"].includes(component.value) ? undefined : powerMethod.value);
const lockState = computed(() => component.value === "lock" ? (["locked", "locking"].includes(props.entity.state) ? "locked" : "unlocked") : undefined);
const cameraData = ref();
let cameraLoadSequence = 0;
watch(() => component.value === "camera" ? props.entity.entityId : undefined, async (entityId) => {
  if (!entityId || !props.entity.available || props.entity.capabilities?.snapshot?.supported === false) return;
  const sequence = ++cameraLoadSequence;
  try {
    const result = await props.loadCameraSnapshot(props.entity, { width: 480, height: 270 });
    if (sequence === cameraLoadSequence) cameraData.value = result;
  } catch {
    if (sequence === cameraLoadSequence) cameraData.value = undefined;
  }
}, { immediate: true });
const cameraSrc = computed(() => cameraData.value?.data ? `data:${cameraData.value.contentType || "image/jpeg"};base64,${cameraData.value.data}` : "");
</script>

<template>
  <article class="entity-card ha-tile-card" :data-component="component" :class="{ active: appearance.active, unavailable: appearance.unavailable, 'sensor-card': component === 'sensor', 'geo-location-card': component === 'geo_location', 'button-card': component === 'button', 'event-card': component === 'event', 'scene-card': component === 'scene', 'script-card': component === 'script', 'number-card': component === 'number', 'date-card': component === 'date', 'datetime-card': component === 'datetime', 'text-card': component === 'text', 'select-card': component === 'select', 'image-card': component === 'image', 'camera-card': component === 'camera', 'calendar-card': component === 'calendar', 'time-card': component === 'time', 'timer-card': component === 'timer', 'schedule-card': component === 'schedule', 'counter-card': component === 'counter', 'todo-card': component === 'todo', 'media-player-card': component === 'media_player', 'remote-card': component === 'remote', 'siren-card': component === 'siren', 'automation-card': component === 'automation', 'alarm-card': component === 'alarm_control_panel', 'switch-card': component === 'switch', 'lawn-mower-card': component === 'lawn_mower', 'valve-card': component === 'valve', 'vacuum-card': component === 'vacuum', 'fan-card': component === 'fan', 'water-heater-card': component === 'water_heater', 'humidifier-card': component === 'humidifier', 'climate-card': component === 'climate', 'weather-card': component === 'weather', 'lock-card': lockState, locked: lockState === 'locked', unlocked: lockState === 'unlocked' }" :style="{ '--tile-color': appearance.color }" tabindex="0" @click="$emit('open', entity)" @keydown.enter="$emit('open', entity)" @keydown.space.prevent="$emit('open', entity)">
    <div v-if="component === 'camera'" class="camera-card-preview"><img v-if="cameraSrc" :src="cameraSrc" :alt="entity.name || entity.entityId" /><EntityIcon v-else :entity="entity" :snapshot="snapshot" :size="32" /></div>
    <button v-if="['switch', 'lock'].includes(component)" type="button" class="pixelmug-card-toggle" :class="{ selected: pixelMugSelected }" :disabled="pixelMugBusy" role="switch" :aria-checked="pixelMugSelected" :title="pixelMugSelected ? t('pixelMug.hide') : t('pixelMug.show')" @click.stop="emit('pixelmug', entity, !pixelMugSelected)" @keydown.stop>
      <span class="pixelmug-card-screen">PM</span><i></i>
    </button>
    <div class="tile-main">
      <button v-if="iconMethod" type="button" class="tile-icon-action" :title="t(`action.${iconMethod}`)" @click.stop="emit('call', entity, iconMethod, {})" @keydown.stop>
        <EntityIcon :entity="entity" :snapshot="snapshot" :size="25" :framed="!['media_player', 'binary_sensor', 'sensor', 'geo_location', 'device_tracker', 'zone', 'alarm_control_panel', 'counter', 'script', 'calendar'].includes(component)" />
      </button>
      <EntityIcon v-else :entity="entity" :snapshot="snapshot" :size="25" :framed="!['media_player', 'binary_sensor', 'sensor', 'geo_location', 'device_tracker', 'zone', 'alarm_control_panel', 'counter', 'script', 'calendar'].includes(component)" />
      <div class="tile-info"><strong>{{ entity.name || entity.entityId }}</strong><span><TimerValue v-if="component === 'timer'" :entity="entity" /><template v-else>{{ secondary }}</template></span></div>
    </div>
    <MediaPlayerCardControl v-if="component === 'media_player'" :entity="entity" :snapshot="snapshot" @call="(method, params) => emit('call', entity, method, params)" />
    <AlarmControlPanelCardControl v-else-if="component === 'alarm_control_panel'" :entity="entity" :snapshot="snapshot" @call="(method, params) => emit('call', entity, method, params)" />
    <TileFeature v-if="component !== 'binary_sensor' && !['sensor', 'geo_location', 'button', 'event', 'scene', 'script', 'number', 'date', 'datetime', 'text', 'select', 'image', 'camera', 'calendar', 'time', 'timer', 'schedule', 'counter', 'todo', 'media_player', 'remote', 'siren', 'automation', 'alarm_control_panel', 'switch', 'input_boolean', 'lawn_mower', 'valve', 'vacuum', 'humidifier', 'weather'].includes(component)" :entity="entity" :snapshot="snapshot" @call="(method, params) => emit('call', entity, method, params)" />
  </article>
</template>
