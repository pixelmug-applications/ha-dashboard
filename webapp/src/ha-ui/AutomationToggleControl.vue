<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { entityPowerAction } from "../../model.js";
import { resolveEntityAppearance } from "./entityAppearance.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const active = computed(() => resolveEntityAppearance(props.snapshot, props.entity).active);
const method = computed(() => entityPowerAction(props.snapshot, props.entity));
const title = computed(() => method.value ? t(`action.${method.value}`, method.value) : "");

function toggle() {
  if (props.busy || !props.entity.available || !method.value) return;
  emit("call", method.value, {});
}
</script>

<template>
  <button type="button" class="automation-toggle" :class="{ active }" role="switch" :aria-checked="active" :aria-label="title" :title="title" :disabled="busy || !entity.available || !method" @click="toggle">
    <span></span>
  </button>
</template>
