<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { entityPowerAction } from "../../model.js";
import { resolveEntityAppearance } from "./entityAppearance.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const method = computed(() => entityPowerAction(props.snapshot, props.entity));
const title = computed(() => method.value ? t(`action.${method.value}`, method.value) : "");

function toggle() {
  if (props.busy || !props.entity.available || !method.value) return;
  emit("call", method.value, {});
}
</script>

<template>
  <button type="button" class="switch-power-control input-boolean-power-control" :class="{ active: appearance.active }" :style="{ '--switch-color': appearance.color }" :title="title" :aria-label="title" :aria-pressed="appearance.active" :disabled="busy || !entity.available || !method" @click="toggle">
    <span class="switch-power-thumb">
      <MdiIcon :icon="appearance.active ? 'mdi:power' : 'mdi:power-off'" :size="29" />
    </span>
  </button>
</template>
