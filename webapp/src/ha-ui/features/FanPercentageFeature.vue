<script setup>
import { ref, watch } from "vue";
const props = defineProps({ entity: { type: Object, required: true }, capability: { type: Object, default: () => ({}) }, color: { type: String, required: true } });
defineEmits(["call"]);
const percentage = ref(50);
watch(() => props.capability.value, (value) => { percentage.value = Number(value) || 0; }, { immediate: true });
</script>
<template><div class="tile-slider fan-tile-slider" :class="{ active: entity.state === 'on' && percentage > 0 }" :style="{ '--feature-color': color, '--feature-value': `${percentage}%` }"><input v-model.number="percentage" type="range" :min="capability.min ?? 0" :max="capability.max ?? 100" :step="capability.step || 1" aria-label="Percentage" @click.stop @change="$emit('call', 'setPercentage', { percentage })" /><span v-if="entity.state === 'on' && percentage > 0">{{ percentage }}%</span></div></template>
