<script setup>
import { useI18n } from "../../i18n.js";
import MdiIcon from "../MdiIcon.vue";
defineProps({ active: Boolean, method: { type: String, required: true }, color: { type: String, required: true } });
defineEmits(["call"]);
const { t } = useI18n();
</script>
<template><button class="tile-toggle" type="button" :class="{ active }" :style="{ '--feature-color': color }" @click.stop="$emit('call', method, {})"><MdiIcon icon="mdi:power" :size="20" />{{ t(`action.${method}`, method) }}</button></template>
