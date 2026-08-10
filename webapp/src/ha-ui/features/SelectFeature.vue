<script setup>
defineProps({ entity: { type: Object, required: true } });
defineEmits(["call"]);
</script>
<template><select class="tile-select" :value="entity.state" @click.stop @change="$emit('call', 'selectOption', { option: $event.target.value })"><option v-for="option in entity.attributes?.options || []" :key="option" :value="option">{{ option }}</option></select></template>
