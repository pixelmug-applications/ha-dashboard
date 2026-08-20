<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction } from "../../model.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const active = computed(() => props.entity.state === "on");
const method = computed(() => active.value ? "turnOff" : "turnOn");
const available = computed(() => Boolean(availableAction(props.snapshot, props.entity, method.value)));
</script>

<template>
  <button type="button" class="remote-detail-toggle" :class="{ active }" role="switch" :aria-checked="active" :aria-label="t(`action.${method}`)" :disabled="busy || !available || !entity.available" @click="emit('call', method, {})">
    <span></span>
  </button>
</template>
