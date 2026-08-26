<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useI18n } from "./i18n.js";
import { gatewayPrefixFromSearch } from "./gatewayMode.js";
import { BubbleWebApp } from "../../../jeejio-bubble/sdk/WebApp.js";
import { VIEWS, availableAction, buildAreaSections, buildGroups } from "../model.js";
import EntityDetail from "./components/EntityDetail.vue";
import InstallLanding from "./components/InstallLanding.vue";
import RegistryGroup from "./components/RegistryGroup.vue";
import EntityCard from "./components/EntityCard.vue";
import MdiIcon from "./ha-ui/MdiIcon.vue";
import { extractTodoItems } from "./ha-ui/todoPresentation.js";
import { installPixelMugApp, mpsConfigFromLocation } from "./pixelMugLaunch.js";
import { PixelMugConfigClient, pixelMugSettingFromDevice } from "./pixelMugConfig.js";

const { t } = useI18n();
const SUPPORTED_CONTRACT_VERSION = 1;
const gatewayPrefix = gatewayPrefixFromSearch(globalThis.location?.search);
const gatewayType = (name) => `${gatewayPrefix}.${name}`;
const snapshot = reactive({ contractVersion: SUPPORTED_CONTRACT_VERSION, profile: "standard-entity", connected: false, config: {}, contracts: {}, entities: [], registries: {}, icons: {} });
const activeView = ref("device");
const query = ref("");
const activeEntityId = ref();
const connection = ref("pending");
const busy = ref(false);
const message = reactive({ text: "", error: false });
const error = ref("");
const pixelMugEntityIds = ref(new Set());
const pixelMugSettings = ref(new Map());
const pixelMugBusyEntityIds = ref(new Set());
const dashboardEntered = ref(false);
const installPhase = ref("idle");
const installError = ref("");
const installDeviceName = ref("");
const mpsConfig = mpsConfigFromLocation();
let webapp;
let pixelMugDevice;
let pixelMugConfigClient;
const iconRefreshTimers = new Map();

const groups = computed(() => buildGroups(snapshot, activeView.value, query.value));
const areaSections = computed(() => buildAreaSections(snapshot, query.value, t("browse.otherAreas")));
const pixelMugEntities = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase();
  const entities = new Map(snapshot.entities.map((entity) => [entity.entityId, entity]));
  return [...pixelMugSettings.value.values()]
    .filter((setting) => setting.enabled !== false)
    .map((setting) => entities.get(setting.entityId) || {
      entityId: setting.entityId,
      domain: setting.domain || String(setting.entityId).split(".", 1)[0],
      name: setting.displayName || setting.entityId,
      state: "unavailable",
      available: false,
      attributes: {},
      capabilities: {},
    })
    .filter((entity) => {
      const setting = pixelMugSettings.value.get(entity.entityId);
      return !needle || `${entity.name || ""} ${entity.entityId} ${entity.state || ""} ${setting?.displayName || ""}`.toLocaleLowerCase().includes(needle);
    })
    .sort((left, right) => String(left.name || left.entityId).localeCompare(String(right.name || right.entityId), "zh-CN"));
});
const entityCount = computed(() => activeView.value === "pixelmug"
  ? pixelMugEntities.value.length
  : activeView.value === "area"
    ? areaSections.value.reduce((sum, section) => sum + section.areas.reduce((areaSum, area) => areaSum + area.entities.length, 0), 0)
    : groups.value.reduce((sum, group) => sum + group.entities.length, 0));
const hasGroups = computed(() => activeView.value === "pixelmug"
  ? pixelMugEntities.value.length > 0
  : activeView.value === "area" ? areaSections.value.some((section) => section.areas.length) : groups.value.length > 0);
const activeEntity = computed(() => snapshot.entities.find((entity) => entity.entityId === activeEntityId.value));
const activePixelMugSetting = computed(() => activeEntity.value ? pixelMugSettings.value.get(activeEntity.value.entityId) : undefined);
const connectionText = computed(() => t(`connection.${connection.value}`));

onMounted(async () => {
  try {
    webapp = new BubbleWebApp();
    await preparePixelMug();
  } catch (cause) {
    installPhase.value = "failed";
    installError.value = cause.message;
  }
});

async function preparePixelMug() {
  installError.value = "";
  try {
    const result = await installPixelMugApp(webapp, mpsConfig, (phase, device) => {
      installPhase.value = phase;
      if (device) installDeviceName.value = device.name || "PixelMugS1";
    });
    pixelMugDevice = result.device;
    pixelMugConfigClient = new PixelMugConfigClient(webapp, pixelMugDevice);
  } catch (cause) {
    installPhase.value = "failed";
    installError.value = cause.message;
  }
}

async function enterDashboard() {
  if (installPhase.value !== "ready") return;
  dashboardEntered.value = true;
  try {
    bindBridgeEvents();
    connection.value = "syncing";
    const [response, pixelMugResponse] = await Promise.all([
      webapp.request(gatewayType("bootstrap")),
      webapp.request(gatewayType("pixelmug.list")),
    ]);
    replaceSnapshot(response.result);
    pixelMugEntityIds.value = new Set(pixelMugResponse.result?.entityIds || []);
    pixelMugSettings.value = new Map((pixelMugResponse.result?.settings || []).map((item) => [item.entityId, item]));
    connection.value = response.result.connected === false ? "offline" : "online";
    loadIcons(snapshot.entities);
  } catch (cause) {
    connection.value = "failed";
    error.value = cause.message;
  }
}

function bindBridgeEvents() {
  webapp.on(gatewayType("stateChanged"), ({ payload }) => {
    const index = snapshot.entities.findIndex((entity) => entity.entityId === payload.entityId);
    if (!payload.entity && index >= 0) snapshot.entities.splice(index, 1);
    else if (payload.entity && index >= 0) snapshot.entities[index] = payload.entity;
    else if (payload.entity) snapshot.entities.push(payload.entity);
    if (payload.entity) scheduleIconLoad(payload.entity);
  });
  webapp.on(gatewayType("registriesChanged"), ({ payload }) => { snapshot.registries = payload.registries; snapshot.entities = payload.entities; loadIcons(payload.entities); });
  webapp.on(gatewayType("capabilitiesChanged"), ({ payload }) => { if (payload.entities) snapshot.entities = payload.entities; });
  webapp.on(gatewayType("catalogChanged"), ({ payload }) => {
    snapshot.contracts[payload.domain] = payload.contract;
    const replacements = new Map((payload.entities || []).map((entity) => [entity.entityId, entity]));
    snapshot.entities = snapshot.entities.map((entity) => replacements.get(entity.entityId) || entity);
  });
  webapp.on(gatewayType("connectionChanged"), ({ payload }) => { connection.value = payload.connected ? "online" : "offline"; });
}

async function loadIcons(entities) {
  const entityIds = entities.map((entity) => entity.entityId).filter(Boolean);
  if (!entityIds.length) return;
  try {
    const response = await webapp.request(gatewayType("icons.resolve"), { entityIds });
    Object.assign(snapshot.icons, response.result?.icons || {});
  } catch {
    // Local domain/device-class fallbacks keep the dashboard usable with older gateways.
  }
}

function scheduleIconLoad(entity) {
  clearTimeout(iconRefreshTimers.get(entity.entityId));
  iconRefreshTimers.set(entity.entityId, setTimeout(() => {
    iconRefreshTimers.delete(entity.entityId);
    loadIcons([entity]);
  }, 500));
}

async function loadHistory(entityId, hours = 24) {
  const requests = await Promise.allSettled([
    webapp.request(gatewayType("history.get"), { entityId, hours }),
    webapp.request(gatewayType("statistics.get"), { entityId, hours }),
    webapp.request(gatewayType("logbook.get"), { entityId, hours }),
  ]);
  if (requests[0].status === "rejected" && requests[1].status === "rejected" && requests[2].status === "rejected") throw requests[0].reason;
  return {
    states: requests[0].status === "fulfilled" ? requests[0].value.result?.states || [] : [],
    statistics: requests[1].status === "fulfilled" ? requests[1].value.result?.statistics || [] : [],
    events: requests[2].status === "fulfilled" ? requests[2].value.result?.events || [] : [],
  };
}

async function loadForecast(entity, type) {
  if (!availableAction(snapshot, entity, "getForecast")) throw new Error(t("weather.unsupported"));
  const response = await webapp.request(gatewayType("entity.call"), { entityId: entity.entityId, method: "getForecast", params: { type } });
  return response.result;
}

async function loadImage(entity) {
  const response = await webapp.request(gatewayType("image.get"), { entityId: entity.entityId });
  return response.result;
}

const cameraSnapshotCache = new Map();
async function loadCameraSnapshot(entity, options = {}) {
  const width = options.width;
  const height = options.height;
  const cacheKey = `${entity.entityId}:${width || "auto"}x${height || "auto"}`;
  const cached = cameraSnapshotCache.get(cacheKey);
  if (!options.force && cached && Date.now() - cached.cachedAt < 30000) return cached.result;
  const response = await webapp.request(gatewayType("camera.snapshot.get"), {
    entityId: entity.entityId,
    width,
    height,
  });
  cameraSnapshotCache.set(cacheKey, { result: response.result, cachedAt: Date.now() });
  return response.result;
}

async function loadTodoItems(entity) {
  if (!availableAction(snapshot, entity, "getItems")) throw new Error(t("todo.unsupported"));
  const responses = await Promise.all(["needs_action", "completed"].map((status) =>
    webapp.request(gatewayType("entity.call"), { entityId: entity.entityId, method: "getItems", params: { status } })));
  return { items: responses.flatMap((response) => extractTodoItems(response.result, entity.entityId)) };
}

function replaceSnapshot(value) {
  if (value.contractVersion !== SUPPORTED_CONTRACT_VERSION || value.profile !== "standard-entity") {
    throw new Error(t("message.incompatible", { version: value.contractVersion ?? "?" }));
  }
  snapshot.contractVersion = value.contractVersion;
  snapshot.profile = value.profile;
  snapshot.connected = value.connected;
  snapshot.config = value.config || {};
  snapshot.contracts = value.contracts || {};
  snapshot.entities = value.entities || [];
  snapshot.registries = value.registries || {};
}

function changeView(view) { activeView.value = view; }
function openEntity(entity) { activeEntityId.value = entity.entityId; message.text = ""; message.error = false; }
async function performEntityCall(entity, method, params = {}) {
  if (busy.value) throw new Error(t("message.sending"));
  if (!availableAction(snapshot, entity, method)) {
    const cause = new Error(t("message.unsupported"));
    message.text = cause.message; message.error = true; throw cause;
  }
  busy.value = true; message.text = t("message.sending"); message.error = false;
  try {
    const response = await webapp.request(gatewayType("entity.call"), { entityId: entity.entityId, method, params });
    message.text = t("message.sent", { action: t(`action.${method}`, method) });
    return response.result;
  } catch (cause) {
    message.text = cause.message; message.error = true;
    throw cause;
  } finally { busy.value = false; }
}
function callEntity(entity, method, params = {}) { performEntityCall(entity, method, params).catch(() => {}); }
async function togglePixelMug(entity, enabled) {
  if (pixelMugBusyEntityIds.value.has(entity.entityId)) return;
  pixelMugBusyEntityIds.value = new Set([...pixelMugBusyEntityIds.value, entity.entityId]);
  try {
    const response = await webapp.request(gatewayType("pixelmug.set"), { entityId: entity.entityId, enabled });
    applyPixelMugResponse(response.result);
  } catch (cause) {
    globalThis.alert?.(cause.message);
  } finally {
    const next = new Set(pixelMugBusyEntityIds.value);
    next.delete(entity.entityId);
    pixelMugBusyEntityIds.value = next;
  }
}

function applyPixelMugResponse(result = {}) {
  pixelMugEntityIds.value = new Set(result.entityIds || []);
  pixelMugSettings.value = new Map((result.settings || []).map((item) => [item.entityId, item]));
}

async function syncPixelMugSetting(entity, value) {
  const setting = { ...value, entityId: entity.entityId, domain: entity.domain };
  const source = gatewayPrefix === "ha.external" ? "external" : "lan";
  if (!pixelMugConfigClient) throw new Error("PixelMug is not connected.");
  await pixelMugConfigClient.sync(setting, source);
  const response = await webapp.request(gatewayType("pixelmug.configure"), setting);
  applyPixelMugResponse(response.result);
  return pixelMugSettings.value.get(entity.entityId) || setting;
}

async function loadPixelMugSetting(entity) {
  if (!pixelMugConfigClient) throw new Error("PixelMug is not connected.");
  const source = gatewayPrefix === "ha.external" ? "external" : "lan";
  const item = await pixelMugConfigClient.load(source, entity.entityId);
  const setting = pixelMugSettingFromDevice(entity, source, item ? [item] : []);
  const next = new Map(pixelMugSettings.value);
  if (setting.enabled) next.set(entity.entityId, setting);
  else next.delete(entity.entityId);
  pixelMugSettings.value = next;
  pixelMugEntityIds.value = new Set(next.keys());
  return setting;
}
</script>

<template>
  <InstallLanding v-if="!dashboardEntered" :phase="installPhase" :error="installError" :config="mpsConfig" :device-name="installDeviceName" @install="preparePixelMug" @enter="enterDashboard" />
  <template v-else>
  <header class="app-header">
    <div><p class="eyebrow">{{ t('app.eyebrow') }}</p><h1>{{ snapshot.config?.location_name || t('app.fallbackHome') }}</h1></div>
    <button class="connection" :class="connection" type="button" disabled><i></i><span>{{ connectionText }}</span></button>
  </header>
  <main>
    <nav class="tabs" :aria-label="t('view.aria')">
      <button v-for="view in VIEWS" :key="view.id" type="button" class="tab" :class="{ active: activeView === view.id }" @click="changeView(view.id)">{{ t(`view.${view.id}`) }}</button>
    </nav>
    <div class="toolbar">
      <label class="search"><span>⌕</span><input v-model="query" type="search" :placeholder="t('browse.search')" autocomplete="off" /></label>
      <span class="count">{{ t('browse.entities', { count: entityCount }) }}</span>
    </div>

    <section v-if="error" class="empty"><div>!</div><h2>{{ t('message.loadFailed') }}</h2><p>{{ error }}</p></section>
    <section v-else-if="activeView === 'pixelmug' && hasGroups" class="pixelmug-dashboard entity-grid" aria-live="polite">
      <EntityCard v-for="entity in pixelMugEntities" :key="entity.entityId" :entity="entity" :snapshot="snapshot" :load-camera-snapshot="loadCameraSnapshot" :pixel-mug-selected="true" :pixel-mug-busy="pixelMugBusyEntityIds.has(entity.entityId)" @open="openEntity" @call="callEntity" @pixelmug="togglePixelMug" />
    </section>
    <section v-else-if="activeView === 'area' && hasGroups" class="area-sections" aria-live="polite">
      <section v-for="section in areaSections" :key="section.id" class="area-floor-section">
        <h2 class="area-floor-heading"><MdiIcon :icon="section.icon || 'mdi:home-outline'" :size="15" />{{ section.name }}</h2>
        <div class="area-floor-grid">
          <RegistryGroup v-for="area in section.areas" :key="area.id" :group="area" :snapshot="snapshot" :load-camera-snapshot="loadCameraSnapshot" :pixel-mug-entity-ids="pixelMugEntityIds" :pixel-mug-busy-entity-ids="pixelMugBusyEntityIds" :force-expanded="Boolean(query.trim())" area-card @open="openEntity" @call="callEntity" @pixelmug="togglePixelMug" />
        </div>
      </section>
    </section>
    <section v-else-if="groups.length" class="groups" aria-live="polite">
      <RegistryGroup v-for="group in groups" :key="`${activeView}:${group.id}`" :group="group" :snapshot="snapshot" :load-camera-snapshot="loadCameraSnapshot" :pixel-mug-entity-ids="pixelMugEntityIds" :pixel-mug-busy-entity-ids="pixelMugBusyEntityIds" :force-expanded="Boolean(query.trim())" :device-layout="activeView === 'device'" @open="openEntity" @call="callEntity" @pixelmug="togglePixelMug" />
    </section>
    <section v-else-if="activeView === 'pixelmug'" class="empty"><div>PM</div><h2>{{ t('pixelMug.dashboardEmptyTitle') }}</h2><p>{{ t('pixelMug.dashboardEmptyBody') }}</p></section>
    <section v-else class="empty"><div>⌂</div><h2>{{ t('browse.emptyTitle') }}</h2><p>{{ t('browse.emptyBody') }}</p></section>
  </main>
  <EntityDetail v-if="activeEntity" :entity="activeEntity" :snapshot="snapshot" :busy="busy" :message="message" :load-history="loadHistory" :load-forecast="loadForecast" :load-image="loadImage" :load-camera-snapshot="loadCameraSnapshot" :load-todo-items="loadTodoItems" :call-entity-action="performEntityCall" :pixel-mug-setting="activePixelMugSetting" :load-pixel-mug-setting="loadPixelMugSetting" :sync-pixel-mug-setting="syncPixelMugSetting" @close="activeEntityId = undefined" @call="callEntity" />
  </template>
</template>
