<script setup>
import { ref, watch } from "vue";
const props = defineProps({ entity: { type: Object, required: true }, method: { type: String, required: true }, param: { type: String, required: true }, color: { type: String, required: true }, value: Number, min: Number, max: Number, step: Number, unit: { type: String, default: "" } });
defineEmits(["call"]);
const current = ref(0);
watch(() => props.value, (value) => { current.value = Number(value) || 0; }, { immediate: true });
</script>
<template><div class="tile-slider" :style="{ '--feature-color': color, '--feature-value': `${((current - min) / Math.max(1, max - min)) * 100}%` }"><input v-model.number="current" type="range" :min="min" :max="max" :step="step || 1" @click.stop @change="$emit('call', method, { [param]: current })" /><span>{{ current }}{{ unit }}</span></div></template>
