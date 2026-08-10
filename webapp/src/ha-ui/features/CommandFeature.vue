<script setup>
import { useI18n } from "../../i18n.js";
import MdiIcon from "../MdiIcon.vue";
defineProps({ commands: { type: Array, required: true } });
defineEmits(["call"]);
const { t } = useI18n();
</script>
<template><div class="tile-command-row" :style="{ '--command-count': commands.length }"><button v-for="command in commands" :key="command.method" type="button" :title="t(`action.${command.method}`, command.method)" @click.stop="$emit('call', command.method, command.params || {})"><MdiIcon :icon="command.icon" :size="21" /><span>{{ command.compact ? '' : t(`action.${command.method}`, command.method) }}</span></button></div></template>
