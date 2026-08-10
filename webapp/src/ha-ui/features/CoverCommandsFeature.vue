<script setup>
import MdiIcon from "../MdiIcon.vue";
defineProps({ canStop: Boolean });
defineEmits(["call"]);
</script>
<template><div class="tile-command-row"><button type="button" @click.stop="$emit('call', 'open', {})"><MdiIcon icon="mdi:arrow-up" /></button><button type="button" :disabled="!canStop" @click.stop="$emit('call', 'stop', {})"><MdiIcon icon="mdi:stop" /></button><button type="button" @click.stop="$emit('call', 'close', {})"><MdiIcon icon="mdi:arrow-down" /></button></div></template>
