<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability } from "../../model.js";
import { dateRelativeTime } from "./datePresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const lastTriggered = computed(() => entityCapability(props.entity, "run")?.lastTriggered);
const lastTriggeredLabel = computed(() => lastTriggered.value
  ? dateRelativeTime({ ...props.entity, lastUpdated: lastTriggered.value }, t)
  : t("automation.never"));
const canTrigger = computed(() => availableAction(props.snapshot, props.entity, "trigger"));

function trigger() {
  if (!props.busy && props.entity.available && canTrigger.value) emit("call", "trigger", { skip_condition: true });
}
</script>

<template>
  <section class="automation-detail-control">
    <div class="automation-last-triggered">
      <strong>{{ t('automation.lastTriggered') }}:</strong>
      <span>{{ lastTriggeredLabel }}</span>
    </div>
    <button type="button" :disabled="busy || !entity.available || !canTrigger" @click="trigger">{{ t('automation.runActions') }}</button>
  </section>
</template>
