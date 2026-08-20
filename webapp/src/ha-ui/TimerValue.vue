<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { useI18n } from "../i18n.js";
import { timerDisplay } from "./timerPresentation.js";

const props = defineProps({ entity: { type: Object, required: true } });
const { t } = useI18n();
const now = ref(Date.now());
const value = computed(() => timerDisplay(props.entity, t, now.value));
let interval;

onMounted(() => { interval = globalThis.setInterval(() => { now.value = Date.now(); }, 1000); });
onBeforeUnmount(() => { if (interval) globalThis.clearInterval(interval); });
</script>

<template>{{ value }}</template>
