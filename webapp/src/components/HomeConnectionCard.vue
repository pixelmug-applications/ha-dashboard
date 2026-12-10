<script setup>
import { mdiArrowRight, mdiCheckCircle, mdiCloudOutline, mdiLinkVariant, mdiShareVariantOutline } from "@mdi/js";
import DashboardButtonMark from "./DashboardButtonMark.vue";

defineProps({
  home: { type: Object, required: true },
  connectionLabel: { type: String, required: true },
  lastOpened: Boolean,
  lastOpenedLabel: { type: String, required: true },
  actionLabel: { type: String, required: true },
  busy: Boolean,
});
defineEmits(["open"]);
</script>

<template>
  <div class="household-featured">
    <h2>{{ home.name }}</h2>
    <div class="household-meta">
      <span class="connection-tag" :class="home.kind"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="home.kind === 'relay' ? mdiCloudOutline : mdiShareVariantOutline" /></svg>{{ connectionLabel }}</span>
      <span v-if="home.baseUrl" class="connection-address"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLinkVariant" /></svg>{{ home.baseUrl }}</span>
    </div>
    <small v-if="lastOpened" class="recent-caption"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiCheckCircle" /></svg>{{ lastOpenedLabel }}</small>
    <button type="button" class="install-primary" :disabled="busy" @click="$emit('open')">
      <DashboardButtonMark />
      {{ actionLabel }}
      <svg class="button-arrow" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowRight" /></svg>
    </button>
  </div>
</template>
