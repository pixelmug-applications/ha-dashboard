<script setup>
import { ref, watch } from "vue";
const props = defineProps({ entity: { type: Object, required: true }, color: { type: String, required: true } });
defineEmits(["call"]);
const percentage = ref(50);
watch(() => props.entity.attributes?.percentage, (value) => { percentage.value = Number(value) || 0; }, { immediate: true });
</script>
<template><div class="tile-slider" :style="{ '--feature-color': color, '--feature-value': `${percentage}%` }"><input v-model.number="percentage" type="range" min="0" max="100" :step="entity.attributes?.percentage_step || 1" aria-label="Fan speed" @click.stop @change="$emit('call', 'setPercentage', { percentage })" /><span>{{ percentage }}%</span></div></template>
