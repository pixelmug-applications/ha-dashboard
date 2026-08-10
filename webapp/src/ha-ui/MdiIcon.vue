<script setup>
import { computed } from "vue";

const props = defineProps({ icon: { type: String, default: "mdi:bookmark" }, size: { type: Number, default: 24 } });
const name = computed(() => /^mdi:([a-z0-9-]+)$/.exec(props.icon)?.[1] || "bookmark");
const style = computed(() => ({ width: `${props.size}px`, height: `${props.size}px`, "--mdi-url": `url('/mdi/${name.value}.svg')` }));
</script>

<template><span class="mdi-icon" :style="style" aria-hidden="true"></span></template>

<style scoped>
.mdi-icon { display: inline-block; flex: none; background: currentColor; -webkit-mask: var(--mdi-url) center / contain no-repeat; mask: var(--mdi-url) center / contain no-repeat; }
</style>
