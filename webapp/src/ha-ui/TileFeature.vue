<script setup>
import { computed } from "vue";
import { availableAction } from "../../model.js";
import { resolveEntityAppearance } from "./entityAppearance.js";
import ClimateTemperatureFeature from "./features/ClimateTemperatureFeature.vue";
import CoverCommandsFeature from "./features/CoverCommandsFeature.vue";
import FanPercentageFeature from "./features/FanPercentageFeature.vue";
import LightBrightnessFeature from "./features/LightBrightnessFeature.vue";
import ToggleFeature from "./features/ToggleFeature.vue";
import CommandFeature from "./features/CommandFeature.vue";
import NumberRangeFeature from "./features/NumberRangeFeature.vue";
import SelectFeature from "./features/SelectFeature.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
defineEmits(["call"]);
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const feature = computed(() => {
  const has = (method) => Boolean(availableAction(props.snapshot, props.entity, method));
  if (props.entity.domain === "light" && has("setBrightness")) return "light";
  if (props.entity.domain === "climate" && has("setTemperature")) return "climate";
  if (["cover", "valve"].includes(props.entity.domain) && has("open") && has("close")) return "cover";
  if (props.entity.domain === "fan" && has("setPercentage")) return "fan";
  if (["number", "input_number"].includes(props.entity.domain) && has("setValue")) return "number";
  if (["select", "input_select"].includes(props.entity.domain) && has("selectOption") && props.entity.attributes?.options?.length) return "select";
  if (props.entity.domain === "humidifier" && has("setHumidity")) return "humidity";
  if (props.entity.domain === "lock") return "lock";
  if (props.entity.domain === "media_player") return "media";
  if (props.entity.domain === "vacuum") return "vacuum";
  if (props.entity.domain === "lawn_mower") return "mower";
  if (props.entity.domain === "timer") return "timer";
  if (props.entity.domain === "counter") return "counter";
  const method = props.entity.state === "on" ? "turnOff" : "turnOn";
  if (has(method)) return method;
  return undefined;
});
const commands = computed(() => {
  const has = (method) => Boolean(availableAction(props.snapshot, props.entity, method));
  const candidates = ({
    lock: props.entity.state === "locked" ? [["unlock", "mdi:lock-open-variant"]] : [["lock", "mdi:lock"]],
    media: props.entity.state === "playing" ? [["pause", "mdi:pause"], ["stop", "mdi:stop"]] : [["play", "mdi:play"]],
    vacuum: [["start", "mdi:play"], ["pause", "mdi:pause"], ["returnToBase", "mdi:home-map-marker"]],
    mower: [["startMowing", "mdi:play"], ["pause", "mdi:pause"], ["dock", "mdi:home-map-marker"]],
    timer: [["start", "mdi:play"], ["pause", "mdi:pause"], ["cancel", "mdi:stop"]],
    counter: [["decrement", "mdi:minus"], ["increment", "mdi:plus"], ["reset", "mdi:restore"]],
  })[feature.value] || [];
  return candidates.filter(([method]) => has(method)).map(([method, icon]) => ({ method, icon, compact: candidates.length > 2 }));
});
</script>
<template>
  <LightBrightnessFeature v-if="feature === 'light'" :entity="entity" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <ClimateTemperatureFeature v-else-if="feature === 'climate'" :entity="entity" @call="(...args) => $emit('call', ...args)" />
  <CoverCommandsFeature v-else-if="feature === 'cover'" :can-stop="Boolean(availableAction(snapshot, entity, 'stop'))" @call="(...args) => $emit('call', ...args)" />
  <FanPercentageFeature v-else-if="feature === 'fan'" :entity="entity" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <NumberRangeFeature v-else-if="feature === 'number'" :entity="entity" method="setValue" param="value" :color="appearance.color" :value="Number(entity.state)" :min="Number(entity.attributes?.min ?? 0)" :max="Number(entity.attributes?.max ?? 100)" :step="Number(entity.attributes?.step ?? 1)" :unit="entity.attributes?.unit_of_measurement || ''" @call="(...args) => $emit('call', ...args)" />
  <SelectFeature v-else-if="feature === 'select'" :entity="entity" @call="(...args) => $emit('call', ...args)" />
  <NumberRangeFeature v-else-if="feature === 'humidity'" :entity="entity" method="setHumidity" param="humidity" :color="appearance.color" :value="Number(entity.attributes?.humidity ?? 50)" :min="Number(entity.attributes?.min_humidity ?? 0)" :max="Number(entity.attributes?.max_humidity ?? 100)" :step="1" unit="%" @call="(...args) => $emit('call', ...args)" />
  <CommandFeature v-else-if="commands.length" :commands="commands" @call="(...args) => $emit('call', ...args)" />
  <ToggleFeature v-else-if="['turnOn', 'turnOff'].includes(feature)" :active="appearance.active" :method="feature" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
</template>
