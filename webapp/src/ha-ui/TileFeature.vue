<script setup>
import { computed } from "vue";
import { availableAction } from "../../model.js";
import { resolveEntityAppearance } from "./entityAppearance.js";
import ClimateTemperatureFeature from "./features/ClimateTemperatureFeature.vue";
import CoverCommandsFeature from "./features/CoverCommandsFeature.vue";
import FanPercentageFeature from "./features/FanPercentageFeature.vue";
import LightBrightnessFeature from "./features/LightBrightnessFeature.vue";
import ToggleFeature from "./features/ToggleFeature.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
defineEmits(["call"]);
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const feature = computed(() => {
  const has = (method) => Boolean(availableAction(props.snapshot, props.entity, method));
  if (props.entity.domain === "light" && has("setBrightness")) return "light";
  if (props.entity.domain === "climate" && has("setTemperature")) return "climate";
  if (["cover", "valve"].includes(props.entity.domain) && has("open") && has("close")) return "cover";
  if (props.entity.domain === "fan" && has("setPercentage")) return "fan";
  const method = props.entity.state === "on" ? "turnOff" : "turnOn";
  if (has(method)) return method;
  return undefined;
});
</script>
<template>
  <LightBrightnessFeature v-if="feature === 'light'" :entity="entity" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <ClimateTemperatureFeature v-else-if="feature === 'climate'" :entity="entity" @call="(...args) => $emit('call', ...args)" />
  <CoverCommandsFeature v-else-if="feature === 'cover'" :can-stop="Boolean(availableAction(snapshot, entity, 'stop'))" @call="(...args) => $emit('call', ...args)" />
  <FanPercentageFeature v-else-if="feature === 'fan'" :entity="entity" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <ToggleFeature v-else-if="feature" :active="appearance.active" :method="feature" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
</template>
