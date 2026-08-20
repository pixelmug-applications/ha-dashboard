<script setup>
import { computed } from "vue";
import { availableAction, entityCapability, entityFeatures, entityPowerAction, featureActions } from "../../model.js";
import { resolveEntityAppearance } from "./entityAppearance.js";
import ClimateTemperatureFeature from "./features/ClimateTemperatureFeature.vue";
import CoverCommandsFeature from "./features/CoverCommandsFeature.vue";
import LockCommandsFeature from "./features/LockCommandsFeature.vue";
import FanPercentageFeature from "./features/FanPercentageFeature.vue";
import LightBrightnessFeature from "./features/LightBrightnessFeature.vue";
import ToggleFeature from "./features/ToggleFeature.vue";
import CommandFeature from "./features/CommandFeature.vue";
import NumberRangeFeature from "./features/NumberRangeFeature.vue";
import SelectFeature from "./features/SelectFeature.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
defineEmits(["call"]);
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const component = computed(() => props.entity.presentation?.component || props.snapshot.contracts?.[props.entity.domain]?.presentation?.component || props.entity.domain);
const cardFeatures = computed(() => entityFeatures(props.snapshot, props.entity, "card"));
const featureTypes = computed(() => new Set(cardFeatures.value.map((feature) => feature.type)));
const capability = (name) => entityCapability(props.entity, name) || {};
const hasFeature = (name) => featureTypes.value.has(name);
const has = (method) => Boolean(availableAction(props.snapshot, props.entity, method));
const feature = computed(() => {
  if (component.value === "lock" && hasFeature("lock") && (has("lock") || has("unlock"))) return "lock";
  if (hasFeature("brightness") && has("setBrightness")) return "brightness";
  if (hasFeature("targetTemperature") && has("setTemperature")) return "targetTemperature";
  if (hasFeature("open") && hasFeature("close") && has("open") && has("close")) return "openClose";
  if (hasFeature("percentage") && has("setPercentage")) return "percentage";
  if (hasFeature("value") && has("setValue") && capability("value").type === "number") return "number";
  if (hasFeature("selection") && has("selectOption") && capability("selection").options?.length) return "selection";
  if (hasFeature("humidity") && has("setHumidity")) return "humidity";
  if (commands.value.length) return "commands";
  if (hasFeature("power")) return "power";
  return undefined;
});
const commands = computed(() => {
  const actions = cardFeatures.value.flatMap((item) => featureActions(props.snapshot, props.entity, item));
  const renderedByFeature = ["setBrightness", "setTemperature", "setPercentage", "setValue", "selectOption", "setHumidity", "open", "close", "stop"];
  if (hasFeature("power")) renderedByFeature.push("turnOn", "turnOff", "toggle");
  const candidates = [...new Set(actions)].filter((method) => !renderedByFeature.includes(method));
  const stateChoice = new Set([
    props.entity.state === "locked" ? "unlock" : "lock",
    props.entity.state === "playing" ? "pause" : "play",
  ]);
  const mutuallyExclusive = new Set(["lock", "unlock", "play", "pause"]);
  return candidates
    .filter((method) => !mutuallyExclusive.has(method) || stateChoice.has(method))
    .slice(0, 3)
    .map((method, _index, list) => ({ method, icon: ACTION_ICONS[method] || "mdi:play", compact: list.length > 2 }));
});
const powerMethod = computed(() => entityPowerAction(props.snapshot, props.entity));

const ACTION_ICONS = {
  acknowledge: "mdi:check", activate: "mdi:play", armAway: "mdi:shield-lock", armHome: "mdi:shield-home",
  cancel: "mdi:stop", cleanSpot: "mdi:map-marker-radius", decrement: "mdi:minus", dock: "mdi:home-map-marker",
  increment: "mdi:plus", lock: "mdi:lock", pause: "mdi:pause", play: "mdi:play", press: "mdi:gesture-tap-button",
  reset: "mdi:restore", returnToBase: "mdi:home-map-marker", run: "mdi:play", start: "mdi:play",
  startMowing: "mdi:play", trigger: "mdi:play", turnOn: "mdi:bell-ring", unlock: "mdi:lock-open-variant",
};
</script>
<template>
  <LightBrightnessFeature v-if="feature === 'brightness'" :entity="entity" :capability="capability('brightness')" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <ClimateTemperatureFeature v-else-if="feature === 'targetTemperature'" :entity="entity" :capability="capability('targetTemperature')" @call="(...args) => $emit('call', ...args)" />
  <CoverCommandsFeature v-else-if="feature === 'openClose'" :can-stop="Boolean(availableAction(snapshot, entity, 'stop'))" @call="(...args) => $emit('call', ...args)" />
  <LockCommandsFeature v-else-if="feature === 'lock'" :entity="entity" :can-lock="has('lock')" :can-unlock="has('unlock')" @call="(...args) => $emit('call', ...args)" />
  <FanPercentageFeature v-else-if="feature === 'percentage'" :entity="entity" :capability="capability('percentage')" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
  <NumberRangeFeature v-else-if="feature === 'number'" :entity="entity" method="setValue" param="value" :color="appearance.color" :value="Number(capability('value').value)" :min="Number(capability('value').min ?? 0)" :max="Number(capability('value').max ?? 100)" :step="Number(capability('value').step ?? 1)" :unit="capability('value').unit || ''" @call="(...args) => $emit('call', ...args)" />
  <SelectFeature v-else-if="feature === 'selection'" :value="capability('selection').value" :options="capability('selection').options" @call="(...args) => $emit('call', ...args)" />
  <NumberRangeFeature v-else-if="feature === 'humidity'" :entity="entity" method="setHumidity" param="humidity" :color="appearance.color" :value="Number(capability('humidity').value ?? 50)" :min="Number(capability('humidity').min ?? 0)" :max="Number(capability('humidity').max ?? 100)" :step="Number(capability('humidity').step ?? 1)" unit="%" @call="(...args) => $emit('call', ...args)" />
  <CommandFeature v-else-if="feature === 'commands'" :commands="commands" @call="(...args) => $emit('call', ...args)" />
  <ToggleFeature v-else-if="feature === 'power' && powerMethod && component !== 'light'" :active="appearance.active" :method="powerMethod" :color="appearance.color" @call="(...args) => $emit('call', ...args)" />
</template>
