<script setup>
defineProps({ value: String, options: { type: Array, default: () => [] } });
defineEmits(["call"]);
</script>
<template><select class="tile-select" :value="value" @click.stop @change="$emit('call', 'selectOption', { option: $event.target.value })"><option v-for="option in options" :key="option" :value="option">{{ option }}</option></select></template>
