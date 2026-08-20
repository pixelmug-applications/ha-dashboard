<script setup>
import { computed, ref } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";
import AlarmCodeDialog from "./AlarmCodeDialog.vue";
import { ALARM_MODES, alarmNeedsCode } from "./alarmPresentation.js";
const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const pending = ref();
const modes = computed(() => ALARM_MODES.filter((mode) => availableAction(props.snapshot, props.entity, mode.method)));
function choose(mode) {
  if (alarmNeedsCode(props.entity, mode.method)) pending.value = mode;
  else emit("call", mode.method, {});
}
function confirm(code) { const mode = pending.value; pending.value = undefined; if (mode) emit("call", mode.method, { code }); }
</script>
<template>
  <section class="alarm-detail-control" :class="{ armed: entity.state !== 'disarmed' }">
    <div class="alarm-mode-capsule">
      <button v-for="mode in modes" :key="mode.method" type="button" :class="{ selected: entity.state === mode.state }" :disabled="busy || !entity.available" @click="choose(mode)"><MdiIcon :icon="mode.icon" :size="24" /><span>{{ t(mode.label) }}</span></button>
    </div>
    <AlarmCodeDialog :open="Boolean(pending)" :format="entity.capabilities?.alarm?.codeFormat" :busy="busy" @cancel="pending = undefined" @confirm="confirm" />
  </section>
</template>
