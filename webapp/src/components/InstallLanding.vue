<script setup>
import { mdiAlertCircleOutline, mdiArrowLeft, mdiCupOutline, mdiRefresh } from "@mdi/js";
import DashboardBrand from "./DashboardBrand.vue";
import { useI18n } from "../i18n.js";
import { localizeError } from "../errorText.js";
import pixelHome from "../../assets/pixel-home.svg";
import pixelMugLogo from "../../assets/pixelmug-logo.svg?raw";

defineProps({
  homeName: { type: String, default: "" },
  phase: { type: String, required: true },
  error: { type: String, default: "" },
  deviceName: { type: String, default: "" },
});
defineEmits(["back", "retry"]);
const { t, locale } = useI18n();
</script>

<template>
  <main class="install-landing household-landing">
    <section class="install-card household-card household-home-card" data-page="launch" :aria-busy="phase !== 'failed'">
      <DashboardBrand />
      <div class="household-home-heading">
        <h1>
          <button v-if="homeName" class="heading-back" type="button" :aria-label="t('launch.back')" @click="$emit('back')">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowLeft" /></svg>
          </button>
          {{ t('launch.title') }}
        </h1>
        <p v-if="homeName" class="household-intro">{{ homeName }}</p>
        <img class="home-heading-illustration" :src="pixelHome" width="225" height="146" alt="" />
      </div>
      <div v-if="phase === 'failed'" class="launch-failure" role="alert">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiAlertCircleOutline" /></svg>
        <div><strong>{{ t('launch.failed') }}</strong><p v-if="error">{{ localizeError(error, locale) }}</p></div>
      </div>
      <div v-else class="household-info discovery-status" role="status">
        <span class="launch-status-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="mdiCupOutline" /></svg></span>
        <div><strong>{{ t(`launch.${phase}`) }}</strong><small v-if="deviceName" class="launch-device">{{ deviceName }}</small></div>
      </div>
      <button v-if="phase === 'failed'" class="install-primary" type="button" @click="$emit('retry')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRefresh" /></svg>
        {{ t('settings.retry') }}
      </button>
      <div v-else class="launch-art" aria-hidden="true" v-html="pixelMugLogo"></div>
    </section>
  </main>
</template>

<style scoped>
.launch-status-icon {
  display: grid;
  place-items: center;
  flex: 0 0 44px;
  height: 44px;
  border-radius: 50%;
  background: #e2f0ff;
}

.launch-art {
  display: grid;
  place-items: center;
  min-height: clamp(172px, 42vh, 360px);
}

.launch-art :deep(svg) {
  width: clamp(96px, 32vw, 144px);
  height: auto;
}

.launch-art :deep(svg > rect:first-child) {
  fill: transparent;
}

.launch-art :deep(rect[x]) {
  animation: 2s steps(1, end) infinite;
}

/* The asset lists the six dots row by row. All turn off together. */
.launch-art :deep(rect:nth-of-type(2)) { animation-name: dot-one; }
.launch-art :deep(rect:nth-of-type(3)) { animation-name: dot-two; }
.launch-art :deep(rect:nth-of-type(4)) { animation-name: dot-three; }
.launch-art :deep(rect:nth-of-type(5)) { animation-name: dot-four; }
.launch-art :deep(rect:nth-of-type(6)) { animation-name: dot-five; }
.launch-art :deep(rect:nth-of-type(7)) { animation-name: dot-six; }

@keyframes dot-one   { 0%, 90% { opacity: 0; } 10% { opacity: 1; } }
@keyframes dot-two   { 0%, 90% { opacity: 0; } 20% { opacity: 1; } }
@keyframes dot-three { 0%, 90% { opacity: 0; } 30% { opacity: 1; } }
@keyframes dot-four  { 0%, 90% { opacity: 0; } 40% { opacity: 1; } }
@keyframes dot-five  { 0%, 90% { opacity: 0; } 50% { opacity: 1; } }
@keyframes dot-six   { 0%, 90% { opacity: 0; } 60% { opacity: 1; } }

@media (prefers-reduced-motion: reduce) {
  .launch-art :deep(rect[x]) { animation: none; }
}
</style>
