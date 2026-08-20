<script setup>
import { computed, ref, watch } from "vue";
const props = defineProps({ entity: { type: Object, required: true }, capability: { type: Object, default: () => ({}) }, color: { type: String, required: true } });
const emit = defineEmits(["call"]);
const brightness = ref(50);
watch(() => props.capability.value, (value) => { brightness.value = Math.max(1, Number(value) || 50); }, { immediate: true });
const style = computed(() => ({ "--feature-color": props.color, "--feature-value": `${brightness.value}%` }));
</script>
<template><div class="tile-slider" :style="style"><input v-model.number="brightness" type="range" min="1" max="100" aria-label="Brightness" @click.stop @change="$emit('call', 'setBrightness', { percent: brightness })" /><span>{{ brightness }}%</span></div></template>
