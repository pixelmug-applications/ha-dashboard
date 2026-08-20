<script setup>
import { computed } from "vue";
import { availableAction } from "../../model.js";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({
  entity: { type: Object, required: true },
  snapshot: { type: Object, required: true },
  busy: Boolean,
});
const emit = defineEmits(["call"]);
const { t } = useI18n();

const state = computed(() => String(props.entity.state || "unknown"));
const moving = computed(() => state.value === "mowing");
const paused = computed(() => state.value === "paused");
const docked = computed(() => state.value === "docked");
const primaryMethod = computed(() => moving.value ? "pause" : "startMowing");
const primaryIcon = computed(() => moving.value ? "mdi:pause" : "mdi:play");
const canPrimary = computed(() => Boolean(availableAction(props.snapshot, props.entity, primaryMethod.value)));
const canDock = computed(() => Boolean(availableAction(props.snapshot, props.entity, "dock")));

function call(method) {
  if (!props.busy) emit("call", method, {});
}
</script>

<template>
  <section class="lawn-mower-detail" :class="{ moving, paused, docked, unavailable: !entity.available }">
    <div class="lawn-mower-visual" aria-hidden="true">
      <svg viewBox="0 0 300 280" role="img">
        <g class="grass-marks">
          <path d="M43 69q-8 12 3 20M86 45q7 10 2 21M249 52q10 7 8 19M34 194q-7 11 2 21M78 229q6 12 1 22M257 205q8 10 4 20" />
        </g>
        <g class="mower-machine">
          <rect class="mower-wheel left" x="45" y="156" width="24" height="72" rx="10" />
          <rect class="mower-wheel right" x="231" y="156" width="24" height="72" rx="10" />
          <path class="mower-body" d="M91 61c27-19 91-19 118 0 16 11 26 32 26 54v68c0 34-26 61-59 61h-52c-33 0-59-27-59-61v-68c0-22 10-43 26-54Z" />
          <path class="mower-panel" d="M104 78c23-14 69-14 92 0 13 8 21 24 21 41v60c0 27-20 48-46 48h-42c-26 0-46-21-46-48v-60c0-17 8-33 21-41Z" />
          <circle class="mower-light" cx="150" cy="91" r="5" />
          <circle class="mower-hub" cx="150" cy="188" r="10" />
          <rect v-if="docked" class="mower-dock" x="91" y="238" width="118" height="36" rx="14" />
        </g>
      </svg>
    </div>

    <div class="lawn-mower-actions">
      <button
        v-if="canPrimary"
        type="button"
        :aria-label="t(`action.${primaryMethod}`)"
        :title="t(`action.${primaryMethod}`)"
        :disabled="busy || !entity.available"
        @click="call(primaryMethod)"
      >
        <MdiIcon :icon="primaryIcon" :size="28" />
      </button>
      <button
        v-if="canDock"
        type="button"
        :aria-label="t('action.dock')"
        :title="t('action.dock')"
        :disabled="busy || docked || !entity.available"
        @click="call('dock')"
      >
        <MdiIcon icon="mdi:home-import-outline" :size="29" />
      </button>
    </div>
  </section>
</template>
