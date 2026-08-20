<script setup>
import { computed, ref } from "vue";
import { availableAction } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";
import AlarmCodeDialog from "./AlarmCodeDialog.vue";
import { ALARM_MODES, alarmNeedsCode } from "./alarmPresentation.js";
const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const pending = ref();
const modes = computed(() => [...ALARM_MODES].reverse().filter((mode) => availableAction(props.snapshot, props.entity, mode.method)));
function choose(mode) {
  if (alarmNeedsCode(props.entity, mode.method)) pending.value = mode;
  else emit("call", mode.method, {});
}
function confirm(code) { const mode = pending.value; pending.value = undefined; if (mode) emit("call", mode.method, { code }); }
</script>
<template>
  <div class="alarm-card-actions" :style="{ '--alarm-action-count': modes.length }">
    <button v-for="mode in modes" :key="mode.method" type="button" :class="{ selected: entity.state === mode.state }" :disabled="busy || !entity.available" @click.stop="choose(mode)"><MdiIcon :icon="mode.icon" :size="21" /></button>
  </div>
  <AlarmCodeDialog :open="Boolean(pending)" :format="entity.capabilities?.alarm?.codeFormat" :busy="busy" @cancel="pending = undefined" @confirm="confirm" />
</template>
