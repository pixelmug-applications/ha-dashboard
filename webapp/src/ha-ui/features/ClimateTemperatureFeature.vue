<script setup>
import { computed } from "vue";

const props = defineProps({
  entity: { type: Object, required: true },
  capability: { type: Object, default: () => ({}) },
});
defineEmits(["call"]);

const temperature = computed(() => Number(props.capability.value ?? 22));
const step = computed(() => Number(props.capability.step) || 0.5);
const minimum = computed(() => Number(props.capability.min ?? 7));
const maximum = computed(() => Number(props.capability.max ?? 100));
const isWaterHeater = computed(() => (props.entity.presentation?.component || props.entity.domain) === "water_heater");
const isClimate = computed(() => (props.entity.presentation?.component || props.entity.domain) === "climate");
const unit = computed(() => props.capability.unit || props.entity.attributes?.temperature_unit || (isWaterHeater.value || isClimate.value ? "°C" : "°"));
const displayTemperature = computed(() => `${isWaterHeater.value || isClimate.value ? temperature.value.toFixed(1) : temperature.value}${unit.value}`);

function adjusted(direction) {
  return Math.max(minimum.value, Math.min(maximum.value, temperature.value + step.value * direction));
}
</script>

<template>
  <div class="tile-stepper">
    <button type="button" @click.stop="$emit('call', 'setTemperature', { temperature: adjusted(-1) })">−</button>
    <strong>{{ displayTemperature }}</strong>
    <button type="button" @click.stop="$emit('call', 'setTemperature', { temperature: adjusted(1) })">＋</button>
  </div>
</template>
