<script setup>
import { computed } from "vue";
const props = defineProps({ entity: { type: Object, required: true } });
defineEmits(["call"]);
const temperature = computed(() => Number(props.entity.attributes?.temperature ?? props.entity.attributes?.target_temp_low ?? 22));
const step = computed(() => Number(props.entity.attributes?.target_temp_step) || .5);
</script>
<template><div class="tile-stepper"><button type="button" @click.stop="$emit('call', 'setTemperature', { temperature: temperature - step })">−</button><strong>{{ temperature }}°</strong><button type="button" @click.stop="$emit('call', 'setTemperature', { temperature: temperature + step })">＋</button></div></template>
