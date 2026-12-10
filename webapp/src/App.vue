<script setup>
import { computed, onMounted, onUnmounted, ref } from "vue";
import { mdiChevronLeft } from "@mdi/js";
import { BubbleWebApp } from "@jeejio-bubble/bot/sdk/WebApp.js";
import { useI18n } from "./i18n.js";
import DashboardSettings from "./components/DashboardSettings.vue";
import HomeConnections from "./components/HomeConnections.vue";
import InstallLanding from "./components/InstallLanding.vue";
import DashboardBrand from "./components/DashboardBrand.vue";
import { mpsConfigFromLocation } from "../../common/launch-url.js";
import { installPixelMugApp } from "./pixelMugLaunch.js";
import pixelHome from "../assets/pixel-home.svg";
import pixelRelay from "../assets/pixel-replay.svg";

const { t, locale } = useI18n();
const chinese = computed(() => locale.value === "zh-CN");
const mpsConfig = mpsConfigFromLocation();
const home = ref();
const webappReady = ref(false);
const installPhase = ref("idle");
const installError = ref("");
const installDeviceName = ref("");
let webapp;
let launchController;
let launch = {};

function initializeWebApp() {
  installPhase.value = "idle";
  installError.value = "";
  try {
    webapp = new BubbleWebApp({ ble: false });
    const url = new URL(window.location.href);
    launch = { resume: url.searchParams.get("ha_resume"), manage: url.searchParams.get("ha_manage"), error: url.searchParams.has("ha_login_error") };
    for (const key of ["ha_resume", "ha_manage", "ha_login_error"]) url.searchParams.delete(key);
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
    webappReady.value = true;
  } catch (error) {
    installPhase.value = "failed";
    installError.value = error.message;
  }
}

onMounted(initializeWebApp);
onUnmounted(() => launchController?.abort());

async function request(type, payload) {
  return (await webapp.request(type, payload)).result;
}

function sendToHome(name, payload, selected = home.value) {
  const { id, kind, source } = selected;
  const prefix = kind === "relay" ? "ha.external" : "ha.local";
  return request(`${prefix}.pixelmug.${name}`, { ...payload, homeId: id, homeSource: source });
}

function connect(selected) {
  home.value = selected;
  launch = {};
  void preparePixelMug();
}

function returnToConnections() {
  launchController?.abort();
  home.value = undefined;
  installPhase.value = "idle";
  installDeviceName.value = "";
}

async function preparePixelMug() {
  launchController?.abort();
  const controller = new AbortController();
  launchController = controller;
  installPhase.value = "finding";
  installError.value = "";
  try {
    await installPixelMugApp(webapp, mpsConfig, (phase, device) => {
      if (controller.signal.aborted) return;
      if (device) installDeviceName.value = device.name || "PixelMugS1";
      if (phase !== "ready") installPhase.value = phase;
    }, controller.signal);
    if (!controller.signal.aborted) installPhase.value = "ready";
  } catch (error) {
    if (controller.signal.aborted) return;
    installPhase.value = "failed";
    installError.value = error.message;
  }
}

</script>

<template>
  <HomeConnections v-if="webappReady && !home" :request="request" :chinese="chinese" :launch="launch" @connected="connect" />
  <InstallLanding v-else-if="installPhase !== 'ready'" :home-name="home?.name" :phase="installPhase" :error="installError"
    :device-name="installDeviceName" @back="returnToConnections" @retry="home ? preparePixelMug() : initializeWebApp()" />
  <main v-else class="dashboard-shell household-landing">
    <section class="household-card household-home-card dashboard-card">
      <DashboardBrand />
      <header class="household-home-heading">
        <div class="dashboard-home-title">
          <button class="household-back" type="button" @click="returnToConnections">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronLeft" /></svg>
            {{ t('settings.switchHome') }}
          </button>
          <h1>{{ home.name }}</h1>
        </div>
        <p class="household-intro">
          {{ t(home.kind === 'relay' ? 'settings.external' : 'settings.lan') }}<template v-if="home.kind === 'lan' && home.baseUrl"> · {{ home.baseUrl }}</template>
        </p>
        <img class="home-heading-illustration" :src="home.kind === 'relay' ? pixelRelay : pixelHome" alt="" />
      </header>
      <DashboardSettings :key="home.id" :load="() => sendToHome('config.activate')" :save="value => sendToHome('config.save', value)" :status="() => sendToHome('config.status')" />
    </section>
  </main>
</template>

<style scoped>
.dashboard-home-title { display: flex; flex-wrap: wrap; align-items: center; gap: 0 6px; }
.dashboard-home-title h1 { min-width: 0; }
.dashboard-card .household-back { padding-inline: 0 4px; white-space: nowrap; }
.dashboard-card .household-home-heading { --entry-art-width: clamp(58px, 24%, 108px); }
</style>
