<script setup>
import { computed } from "vue";
import { resolveEntityAppearance } from "./entityAppearance.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, size: { type: Number, default: 24 }, framed: { type: Boolean, default: true } });
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const climateActivity = computed(() => {
  const component = props.entity.presentation?.component || props.entity.domain;
  if (component !== "climate") return undefined;
  return ({ heating: ["mdi:fire", "#ff6d00"], cooling: ["mdi:snowflake", "#2196f3"], drying: ["mdi:water-percent", "#ffc107"], fan: ["mdi:fan", "#00bcd4"] })[props.entity.attributes?.hvac_action];
});
</script>

<template>
  <span class="entity-state-icon" :class="{ framed, active: appearance.active, unavailable: appearance.unavailable }" :style="{ color: appearance.color }">
    <MdiIcon :icon="appearance.icon" :size="size" />
    <span v-if="climateActivity" class="climate-activity-badge" :style="{ color: climateActivity[1] }"><MdiIcon :icon="climateActivity[0]" :size="11" /></span>
  </span>
</template>
