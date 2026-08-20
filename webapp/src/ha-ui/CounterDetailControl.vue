<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction } from "../../model.js";

const props = defineProps({
  entity: { type: Object, required: true },
  snapshot: { type: Object, required: true },
  busy: Boolean,
});
const emit = defineEmits(["call"]);
const { t } = useI18n();
const actions = computed(() => ["increment", "decrement", "reset"].filter((method) => availableAction(props.snapshot, props.entity, method)));
</script>

<template>
  <div class="counter-detail-control">
    <button v-for="method in actions" :key="method" type="button" :disabled="busy || !entity.available" @click="emit('call', method, {})">{{ t(`action.${method}`) }}</button>
  </div>
</template>
