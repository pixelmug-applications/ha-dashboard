<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { useI18n } from "./i18n.js";
import { BubbleWebApp } from "../../../jeejio-bubble/sdk/WebApp.js";
import { VIEWS, availableAction, buildGroups } from "../model.js";
import EntityDetail from "./components/EntityDetail.vue";
import RegistryGroup from "./components/RegistryGroup.vue";

const { t } = useI18n();
const snapshot = reactive({ connected: false, config: {}, services: {}, catalog: {}, entities: [], registries: {}, icons: {} });
const activeView = ref("device");
const query = ref("");
const activeEntityId = ref();
const connection = ref("pending");
const busy = ref(false);
const message = reactive({ text: "", error: false });
const error = ref("");
let webapp;
const iconRefreshTimers = new Map();

const groups = computed(() => buildGroups(snapshot, activeView.value, query.value));
const entityCount = computed(() => groups.value.reduce((sum, group) => sum + group.entities.length, 0));
const activeEntity = computed(() => snapshot.entities.find((entity) => entity.entityId === activeEntityId.value));
const connectionText = computed(() => t(`connection.${connection.value}`));

onMounted(async () => {
  try {
    webapp = new BubbleWebApp();
    bindBridgeEvents();
    connection.value = "syncing";
    const response = await webapp.request("ha.bootstrap");
    replaceSnapshot(response.result);
    connection.value = response.result.connected === false ? "offline" : "online";
    loadIcons(snapshot.entities);
  } catch (cause) {
    connection.value = "failed";
    error.value = cause.message;
  }
});

function bindBridgeEvents() {
  webapp.on("ha.stateChanged", ({ payload }) => {
    const index = snapshot.entities.findIndex((entity) => entity.entityId === payload.entityId);
    if (!payload.entity && index >= 0) snapshot.entities.splice(index, 1);
    else if (payload.entity && index >= 0) snapshot.entities[index] = payload.entity;
    else if (payload.entity) snapshot.entities.push(payload.entity);
    if (payload.entity) scheduleIconLoad(payload.entity);
  });
  webapp.on("ha.registriesChanged", ({ payload }) => { snapshot.registries = payload.registries; snapshot.entities = payload.entities; loadIcons(payload.entities); });
  webapp.on("ha.servicesChanged", ({ payload }) => { snapshot.services = payload.services; if (payload.entities) snapshot.entities = payload.entities; });
  webapp.on("ha.catalogChanged", ({ payload }) => {
    snapshot.catalog[payload.domain] = payload.contract;
    const replacements = new Map((payload.entities || []).map((entity) => [entity.entityId, entity]));
    snapshot.entities = snapshot.entities.map((entity) => replacements.get(entity.entityId) || entity);
  });
  webapp.on("ha.connectionChanged", ({ payload }) => { connection.value = payload.connected ? "online" : "offline"; });
}

async function loadIcons(entities) {
  const entityIds = entities.map((entity) => entity.entityId).filter(Boolean);
  if (!entityIds.length) return;
  try {
    const response = await webapp.request("ha.icons.resolve", { entityIds });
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
    webapp.request("ha.history.get", { entityId, hours }),
    webapp.request("ha.statistics.get", { entityId, hours }),
    webapp.request("ha.logbook.get", { entityId, hours }),
  ]);
  if (requests[0].status === "rejected" && requests[1].status === "rejected" && requests[2].status === "rejected") throw requests[0].reason;
  return {
    states: requests[0].status === "fulfilled" ? requests[0].value.result?.states || [] : [],
    statistics: requests[1].status === "fulfilled" ? requests[1].value.result?.statistics || [] : [],
    events: requests[2].status === "fulfilled" ? requests[2].value.result?.events || [] : [],
  };
}

function replaceSnapshot(value) {
  snapshot.connected = value.connected;
  snapshot.config = value.config || {};
  snapshot.services = value.services || {};
  snapshot.catalog = value.catalog || {};
  snapshot.entities = value.entities || [];
  snapshot.registries = value.registries || {};
}

function changeView(view) { activeView.value = view; }
function openEntity(entity) { activeEntityId.value = entity.entityId; message.text = ""; message.error = false; }
async function callEntity(entity, method, params = {}) {
  if (busy.value) return;
  if (!availableAction(snapshot, entity, method)) {
    message.text = t("message.unsupported"); message.error = true; return;
  }
  busy.value = true; message.text = t("message.sending"); message.error = false;
  try {
    await webapp.request("ha.entity.call", { entityId: entity.entityId, method, params });
    message.text = t("message.sent", { action: t(`action.${method}`, method) });
  } catch (cause) {
    message.text = cause.message; message.error = true;
  } finally { busy.value = false; }
}
</script>

<template>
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
    <section v-else-if="groups.length" class="groups" aria-live="polite">
      <RegistryGroup v-for="group in groups" :key="`${activeView}:${group.id}`" :group="group" :snapshot="snapshot" :force-expanded="Boolean(query.trim())" @open="openEntity" @call="callEntity" />
    </section>
    <section v-else class="empty"><div>⌂</div><h2>{{ t('browse.emptyTitle') }}</h2><p>{{ t('browse.emptyBody') }}</p></section>
  </main>
  <EntityDetail v-if="activeEntity" :entity="activeEntity" :snapshot="snapshot" :busy="busy" :message="message" :load-history="loadHistory" @close="activeEntityId = undefined" @call="callEntity" />
</template>
