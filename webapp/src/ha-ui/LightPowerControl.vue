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
  if (!props.busy && method.value) emit("call", method.value, {});
}
</script>

<template>
  <div class="light-power-control" :class="{ active: appearance.active }" :style="{ '--light-color': appearance.color }">
    <button type="button" :title="title" :aria-label="title" :aria-pressed="appearance.active" :disabled="busy || !method" @click="toggle">
      <MdiIcon :icon="appearance.icon" :size="29" />
    </button>
  </div>
</template>
