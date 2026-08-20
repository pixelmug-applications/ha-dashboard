<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, stateDisplay } from "../../model.js";
import { relativeTime } from "../presentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();

const activity = computed(() => props.entity.capabilities?.activity || {});
const running = computed(() => activity.value.running ?? props.entity.state === "on");
const status = computed(() => props.entity.available === false
  ? stateDisplay(props.entity, t)
  : t(running.value ? "script.running" : "script.idle"));
const changed = computed(() => relativeTime(props.entity.lastUpdated || props.entity.lastChanged, t));
const canRun = computed(() => availableAction(props.snapshot, props.entity, "run"));
const canCancel = computed(() => availableAction(props.snapshot, props.entity, "cancel"));
</script>

<template>
  <section class="script-detail-control">
    <div class="script-status">
      <strong>{{ status }}</strong>
      <span>{{ changed }}</span>
    </div>
    <div class="script-actions">
      <button type="button" :disabled="busy || !canCancel || !running || !entity.available" @click="emit('call', 'cancel', {})"><span aria-hidden="true">■</span>{{ t('action.cancel') }}</button>
      <button type="button" :disabled="busy || !canRun || !entity.available" @click="emit('call', 'run', {})"><span aria-hidden="true">▶</span>{{ t('action.run') }}</button>
    </div>
  </section>
</template>
