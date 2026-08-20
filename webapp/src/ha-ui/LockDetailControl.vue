<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction } from "../../model.js";
import MdiIcon from "./MdiIcon.vue";
import { resolveEntityIcon } from "./entityAppearance.js";
const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const locked = computed(() => ["locked", "locking"].includes(props.entity.state));
const jammed = computed(() => props.entity.state === "jammed");
const method = computed(() => locked.value ? "unlock" : "lock");
const icon = computed(() => resolveEntityIcon(props.snapshot, props.entity));
const has = (action) => Boolean(availableAction(props.snapshot, props.entity, action));
function call(action) { if (has(action)) emit("call", action, {}); }
</script>
<template><section class="lock-detail-control" :class="{ locked, unlocked: !locked, jammed }"><button class="lock-capsule" type="button" :title="t(`action.${method}`)" :disabled="busy || !has(method)" @click="call(method)"><span class="lock-thumb"><MdiIcon :icon="icon" :size="25" /></span></button><button v-if="has('open')" class="lock-open-door" type="button" :disabled="busy" @click="call('open')">{{ t('action.openDoor') }}</button></section></template>
