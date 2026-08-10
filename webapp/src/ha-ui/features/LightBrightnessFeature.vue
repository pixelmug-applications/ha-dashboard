<script setup>
import { computed, ref, watch } from "vue";
const props = defineProps({ entity: { type: Object, required: true }, color: { type: String, required: true } });
const emit = defineEmits(["call"]);
const brightness = ref(50);
watch(() => props.entity.attributes?.brightness, (value) => { brightness.value = Math.max(1, Math.round((Number(value) || 128) / 255 * 100)); }, { immediate: true });
const style = computed(() => ({ "--feature-color": props.color, "--feature-value": `${brightness.value}%` }));
</script>
<template><div class="tile-slider" :style="style"><input v-model.number="brightness" type="range" min="1" max="100" aria-label="Brightness" @click.stop @change="$emit('call', 'setBrightness', { percent: brightness })" /><span>{{ brightness }}%</span></div></template>
