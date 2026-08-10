<script setup>
import { computed } from "vue";
import { resolveEntityAppearance } from "./entityAppearance.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, size: { type: Number, default: 24 }, framed: { type: Boolean, default: true } });
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
</script>

<template>
  <span class="entity-state-icon" :class="{ framed, active: appearance.active, unavailable: appearance.unavailable }" :style="{ color: appearance.color }">
    <MdiIcon :icon="appearance.icon" :size="size" />
  </span>
</template>
