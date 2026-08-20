<script setup>
import { computed } from "vue";
import { useI18n } from "../../i18n.js";
import MdiIcon from "../MdiIcon.vue";
const props = defineProps({ entity: { type: Object, required: true }, canLock: Boolean, canUnlock: Boolean });
defineEmits(["call"]);
const { t } = useI18n();
const locked = computed(() => ["locked", "locking"].includes(props.entity.state));
</script>
<template><div class="tile-command-row lock-command-row"><button type="button" :class="{ selected: locked }" :disabled="!canLock || locked" :title="t('action.lock')" @click.stop="$emit('call', 'lock', {})"><MdiIcon icon="mdi:lock" :size="21" /></button><button type="button" :class="{ selected: !locked }" :disabled="!canUnlock || !locked" :title="t('action.unlock')" @click.stop="$emit('call', 'unlock', {})"><MdiIcon icon="mdi:lock-open-variant" :size="21" /></button></div></template>
