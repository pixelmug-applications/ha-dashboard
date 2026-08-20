<script setup>
import { computed } from "vue";
import { availableAction } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const state = computed(() => String(props.entity.state || "unknown"));
const cleaning = computed(() => state.value === "cleaning");
const returning = computed(() => state.value === "returning");
const primaryMethod = computed(() => cleaning.value ? "pause" : "start");
const commands = computed(() => [
  { method: primaryMethod.value, icon: cleaning.value ? "mdi:pause" : "mdi:play" },
  { method: "stop", icon: "mdi:stop" },
  { method: "returnToBase", icon: "mdi:home-import-outline" },
  { method: "locate", icon: "mdi:map-marker" },
  { method: "cleanSpot", icon: "mdi:crosshairs-gps" },
].filter(({ method }) => availableAction(props.snapshot, props.entity, method)));
function call(method) { if (!props.busy) emit("call", method, {}); }
</script>

<template>
  <section class="vacuum-detail" :class="{ cleaning, returning, unavailable: !entity.available }">
    <div class="vacuum-visual" aria-hidden="true">
      <svg viewBox="0 0 300 300">
        <g class="vacuum-specks"><circle cx="42" cy="120" r="4"/><circle cx="258" cy="177" r="4"/><circle cx="68" cy="225" r="3"/><circle cx="237" cy="98" r="3"/></g>
        <g class="vacuum-machine">
          <circle class="vacuum-body" cx="150" cy="150" r="102"/>
          <path class="vacuum-bumper" d="M64 134a91 91 0 0 1 172 0"/>
          <circle class="vacuum-turret" cx="150" cy="126" r="22"/>
          <circle class="vacuum-turret-inner" cx="150" cy="126" r="15"/>
          <circle class="vacuum-sensor" cx="150" cy="177" r="8"/>
          <g class="vacuum-rays"><path d="M150 49v-24M107 61 95 39M193 61l12-22M218 88h25"/></g>
          <path v-if="returning" class="vacuum-dock-arrow" d="M130 262h40l-20 28Z"/>
        </g>
      </svg>
    </div>
    <div class="vacuum-actions">
      <button v-for="command in commands" :key="command.method" type="button" :aria-label="t(`action.${command.method}`)" :title="t(`action.${command.method}`)" :disabled="busy || !entity.available || (command.method === 'returnToBase' && returning)" @click="call(command.method)"><MdiIcon :icon="command.icon" :size="28" /></button>
    </div>
  </section>
</template>
