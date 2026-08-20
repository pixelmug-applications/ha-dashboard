<script setup>
import { reactive, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import { splitDuration } from "./timerPresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const duration = reactive({ hours: 0, minutes: 0, seconds: 0 });

watch(() => [props.entity.entityId, entityCapability(props.entity, "timer")?.duration], ([, value]) => {
  Object.assign(duration, splitDuration(value));
}, { immediate: true });

function has(method) { return availableAction(props.snapshot, props.entity, method); }
function normalizedDuration() {
  return {
    hours: Math.max(0, Math.floor(Number(duration.hours) || 0)),
    minutes: Math.max(0, Math.min(59, Math.floor(Number(duration.minutes) || 0))),
    seconds: Math.max(0, Math.min(59, Math.floor(Number(duration.seconds) || 0))),
  };
}
function call(method, params = {}) {
  if (!props.busy && props.entity.available && has(method)) emit("call", method, params);
}
function startWithDuration() { call("start", { duration: normalizedDuration() }); }
</script>

<template>
  <section class="timer-detail-control">
    <div class="timer-duration-field">
      <label><small>hh*</small><input v-model.number="duration.hours" type="number" min="0" inputmode="numeric" :disabled="busy || !entity.available" /></label>
      <b>:</b>
      <label><small>mm*</small><input v-model.number="duration.minutes" type="number" min="0" max="59" inputmode="numeric" :disabled="busy || !entity.available" /></label>
      <b>:</b>
      <label><small>ss*</small><input v-model.number="duration.seconds" type="number" min="0" max="59" inputmode="numeric" :disabled="busy || !entity.available" /></label>
    </div>
    <div class="timer-detail-actions">
      <button v-if="entity.state === 'idle'" type="button" :disabled="busy || !entity.available || !has('start')" @click="startWithDuration">{{ t('timer.start') }}</button>
      <template v-else>
        <button type="button" :disabled="busy || !entity.available || !has('start')" @click="startWithDuration">{{ t('timer.set') }}</button>
        <button v-if="entity.state === 'active'" type="button" :disabled="busy || !entity.available || !has('pause')" @click="call('pause')">{{ t('timer.pause') }}</button>
        <button v-else-if="entity.state === 'paused'" type="button" class="selected" :disabled="busy || !entity.available || !has('start')" @click="call('start')">{{ t('timer.start') }}</button>
        <button type="button" :disabled="busy || !entity.available || !has('cancel')" @click="call('cancel')">{{ t('timer.cancel') }}</button>
        <button type="button" :disabled="busy || !entity.available || !has('finish')" @click="call('finish')">{{ t('timer.finish') }}</button>
      </template>
    </div>
  </section>
</template>
