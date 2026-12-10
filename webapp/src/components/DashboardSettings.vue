<script setup>
import { computed, nextTick, onMounted, onUnmounted, reactive, ref } from "vue";
import { mdiBellOutline, mdiCheck, mdiChevronDown, mdiChevronRight, mdiFilterOutline, mdiLayersTripleOutline, mdiLightningBoltOutline, mdiMonitor, mdiRobotOutline, mdiTagOutline, mdiTuneVariant, mdiViewGridOutline } from "@mdi/js";
import { useI18n } from "../i18n.js";
import { localizeError } from "../errorText.js";
import boardDisplay from "../../../common/board-display.json";
import { BOARD_SHORT_NAME_LIMIT, normalizeBoardShortName, suggestBoardShortName } from "../../../common/board-entity.js";
import { normalizeDashboardSettings } from "../../../common/display-settings.js";
import { filterBoardEntities } from "../dashboardSettings.js";
import { boardEntityIcon, boardEntityIconTone } from "../boardEntityIcon.js";

const props = defineProps({ load: Function, save: Function, status: Function });
const { t, locale } = useI18n();
const page = ref("board");
const tabs = [{ id: "board", icon: mdiMonitor }, { id: "notifications", icon: mdiBellOutline }];
const filterOptions = [
  { id: "all", icon: mdiViewGridOutline },
  { id: "type", icon: mdiLightningBoltOutline },
  { id: "selected", icon: mdiLayersTripleOutline },
  { id: "id", icon: mdiTagOutline },
];
const filter = reactive({ mode: "all", domain: "", query: "" });
const filterOpen = ref(false);
const filterMenu = ref();
const filterTrigger = ref();
const filterInput = ref();
const form = reactive(normalizeDashboardSettings());
const entities = ref([]);
const previousEntities = ref([]);
const selected = ref(new Set());
const entityFields = ref({});
const entityShortNames = ref({});
const automations = ref([]);
const devices = ref([]);
const baseline = ref("");
const loading = ref(true);
const loadFailed = ref(false);
const busy = ref(false);
const error = ref("");
const delivery = ref("");
let timer;

const domainLabel = domain => t(`domain.${domain}`, domain);
const domains = computed(() => [...new Set([...entities.value, ...previousEntities.value].map(entity => entity.domain))]
  .sort((a, b) => domainLabel(a).localeCompare(domainLabel(b), locale.value)));
const boardGroups = computed(() => [
  { key: "results", rows: entities.value },
  { key: "previous", rows: previousEntities.value },
].map(group => ({ ...group, rows: filterBoardEntities(group.rows, { ...filter, selected: selected.value }) }))
  .filter(group => group.rows.length));
const resultCount = computed(() => boardGroups.value.reduce((sum, group) => sum + group.rows.length, 0));
const filterSummary = computed(() => filter.mode === "type" && filter.domain ? domainLabel(filter.domain) : filterLabel(filter.mode));
const draft = computed(() => ({
  settings: normalizeDashboardSettings(form),
  entities: [...selected.value].sort(),
  entityFields: Object.fromEntries([...selected.value].sort().map(id => [id, [...(entityFields.value[id] || [])].sort()])),
  entityShortNames: Object.fromEntries([...selected.value].sort().map(id => [id, entityShortNames.value[id] || ""])),
  automations: automations.value.filter(item => item.enabled).map(({ entityId, deviceId }) => ({ entityId, deviceId }))
    .sort((a, b) => a.entityId.localeCompare(b.entityId)),
}));
const dirty = computed(() => Boolean(baseline.value) && JSON.stringify(draft.value) !== baseline.value);
const unavailable = computed(() => loading.value || loadFailed.value || busy.value);

function filterLabel(mode) {
  return t(`settings.filter.${mode}`, { count: selected.value.size });
}

function closeFilter() {
  filterOpen.value = false;
  filterTrigger.value?.focus();
}

async function chooseFilter(mode) {
  filter.mode = mode;
  closeFilter();
  if (mode === "type" || mode === "id") {
    await nextTick();
    filterInput.value?.focus();
  }
}

function dismissFilter(event) {
  const target = event.type === "focusout" ? event.relatedTarget : event.target;
  if (target && !filterMenu.value?.contains(target)) filterOpen.value = false;
}

function fieldLabel(domain, path) {
  const fields = boardDisplay.domains[domain]?.fields ?? boardDisplay.defaultFields;
  const label = fields.find(field => field.path === path)?.label;
  return label?.[locale.value] ?? label?.["en-US"] ?? path.split(".").at(-1);
}

function updateShortName(id, event) {
  const input = event.target;
  if (input.composing || event.isComposing) return;
  const name = normalizeBoardShortName(input.value);
  if (input.value !== name) input.value = name;
  entityShortNames.value[id] = name;
}

function changeReminderSelection(action) {
  for (const item of automations.value) {
    if (action === "none" || (action === "invert" && item.enabled)) item.enabled = false;
    else if (item.deviceId) item.enabled = true;
  }
}

function finishShortNameComposition(id, event) {
  if (!event.target.composing) return;
  event.target.composing = false;
  updateShortName(id, event);
}

function showConfig(config) {
  if (!config.connected) throw new Error(t("settings.haOffline"));
  entities.value = [...config.entities].sort((a, b) => a.name.localeCompare(b.name) || a.entityId.localeCompare(b.entityId));
  previousEntities.value = config.previousEntities ?? [];
  selected.value = new Set(config.configured);
  entityFields.value = Object.fromEntries(entities.value.map(entity => [entity.entityId, config.entityFields?.[entity.entityId] ?? []]));
  entityShortNames.value = config.entityShortNames ?? {};
  devices.value = config.devices;
  automations.value = config.automations.map(item => ({ ...item, enabled: Boolean(item.deviceId), deviceId: item.deviceId || devices.value[0]?.id || "" }));
  Object.assign(form, normalizeDashboardSettings(config.settings));
  baseline.value = JSON.stringify(draft.value);
  delivery.value = config.synced ? "applied" : config.pending ? "pending" : "";
}

async function load() {
  loading.value = true;
  loadFailed.value = false;
  error.value = "";
  try { showConfig(await props.load()); }
  catch (cause) { loadFailed.value = true; error.value = cause.message; }
  finally { loading.value = false; }
}

async function save() {
  busy.value = true;
  error.value = "";
  try {
    showConfig(await props.save(draft.value));
    if (!delivery.value) delivery.value = "pending";
  } catch (cause) { error.value = cause.message; }
  finally { busy.value = false; }
}

onMounted(() => {
  document.addEventListener("pointerdown", dismissFilter);
  void load();
  let checking = false;
  timer = setInterval(async () => {
    if (checking || busy.value || delivery.value !== "pending") return;
    checking = true;
    try { if ((await props.status()).synced && !busy.value) delivery.value = "applied"; }
    catch { /* The saved configuration remains pending. */ }
    finally { checking = false; }
  }, 3000);
});
onUnmounted(() => {
  document.removeEventListener("pointerdown", dismissFilter);
  clearInterval(timer);
});
</script>

<template>
  <section class="dashboard-settings">
    <nav class="settings-tabs" :aria-label="t('settings.title')">
      <button v-for="tab in tabs" :key="tab.id" type="button" :aria-current="page === tab.id ? 'page' : undefined" @click="page = tab.id">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="tab.icon" /></svg>
        {{ t(`settings.${tab.id}`) }}
      </button>
    </nav>
    <p v-if="loading" role="status">{{ t('settings.loadingConfig') }}</p>
    <p v-if="error" class="settings-error" role="alert">{{ localizeError(error, locale) }} <button v-if="loadFailed" type="button" @click="load">{{ t('settings.retry') }}</button></p>
    <fieldset v-if="page === 'board'" :disabled="unavailable" class="settings-content">
      <section class="settings-panel display-modes" aria-labelledby="display-mode-title">
        <h2 id="display-mode-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiTuneVariant" /></svg>{{ t('settings.carousel') }}</h2>
        <div v-for="mode in ['auto', 'manual']" :key="mode" class="display-option">
          <label class="settings-row">
            <input v-model="form.carouselMode" type="radio" name="carousel-mode" :value="mode" />
            <span>{{ t(`settings.${mode}`) }}<small>{{ t(`settings.${mode}Hint`) }}</small></span>
          </label>
          <label v-if="mode === 'auto' && form.carouselMode === 'auto'" class="settings-row display-interval">
            <span>{{ t('settings.interval') }}</span>
            <select v-model.number="form.carouselInterval"><option v-for="seconds in [10, 20, 30, 60]" :key="seconds" :value="seconds">{{ seconds }}s</option></select>
          </label>
        </div>
      </section>
      <section class="settings-panel" aria-labelledby="entity-panel-title">
        <h2 id="entity-panel-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLayersTripleOutline" /></svg>{{ t('settings.displayContent') }}</h2>
        <p class="entity-panel-hint">{{ t('settings.displayContentHint') }}</p>
        <div ref="filterMenu" class="entity-filter" @focusout="dismissFilter" @keydown.esc.stop="filterOpen && closeFilter()">
          <button ref="filterTrigger" type="button" class="entity-filter-trigger" :aria-expanded="filterOpen" aria-controls="entity-filter-options" @click="filterOpen = !filterOpen">
            <span class="entity-filter-badge"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiFilterOutline" /></svg>{{ t('settings.filter.title') }}</span>
            <span class="entity-filter-value">{{ filterSummary }}</span>
            <svg class="entity-filter-chevron" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronDown" /></svg>
          </button>
          <div v-show="filterOpen" id="entity-filter-options" class="entity-filter-options" role="group" :aria-label="t('settings.filter.title')">
            <button v-for="option in filterOptions" :key="option.id" type="button" :data-filter="option.id" :aria-pressed="filter.mode === option.id" @click="chooseFilter(option.id)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="option.icon" /></svg>
              <span>{{ filterLabel(option.id) }}</span>
              <svg v-if="filter.mode === option.id || option.id === 'type' || option.id === 'id'" class="entity-filter-marker" viewBox="0 0 24 24" aria-hidden="true"><path :d="filter.mode === option.id ? mdiCheck : mdiChevronRight" /></svg>
            </button>
          </div>
        </div>
        <label v-if="filter.mode === 'type'" class="entity-filter-detail">
          <span>{{ t('settings.entityDomain') }}</span>
          <select ref="filterInput" v-model="filter.domain"><option value="">{{ t('settings.allDomains') }}</option><option v-for="domain in domains" :key="domain" :value="domain">{{ domainLabel(domain) }}</option></select>
        </label>
        <label v-if="filter.mode === 'id'" class="entity-filter-detail">
          <span>{{ t('settings.filter.idField') }}</span>
          <input ref="filterInput" v-model="filter.query" type="search" :placeholder="t('settings.filter.idPlaceholder')" autocomplete="off" spellcheck="false" />
        </label>
        <p v-if="!loading && !loadFailed" class="entity-result-count" role="status">{{ t(resultCount === 1 ? 'settings.filter.oneResult' : 'settings.filter.results', { count: resultCount }) }}</p>
        <p v-if="!resultCount && !loading && !loadFailed" class="settings-caption">{{ t('settings.noEntities') }}</p>
        <template v-for="group in boardGroups" :key="group.key">
          <p v-if="group.key === 'previous'" class="settings-caption">{{ t('settings.previousEntities') }}</p>
          <div class="entity-results">
            <div v-for="entity in group.rows" :key="entity.entityId" class="settings-entity">
              <label class="settings-row">
                <input v-model="selected" :value="entity.entityId" class="settings-entity-check" type="checkbox" />
                <svg class="settings-entity-icon" :data-tone="boardEntityIconTone(entity)" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path :d="boardEntityIcon(entity)" fill="currentColor" />
                </svg>
                <span class="settings-entity-text">{{ entity.name }}<small>{{ entity.entityId }}</small></span>
              </label>
              <label v-if="selected.has(entity.entityId)" class="settings-entity-alias">
                <span>{{ t('settings.shortName') }}<small>{{ t('settings.shortNameHint', { count: BOARD_SHORT_NAME_LIMIT }) }}</small></span>
                <input type="text" :value="entityShortNames[entity.entityId] || ''"
                  :maxlength="BOARD_SHORT_NAME_LIMIT" :placeholder="suggestBoardShortName(entity.name, entity.entityId)"
                  autocomplete="off" spellcheck="false"
                  @compositionstart="$event.target.composing = true"
                  @compositionend="finishShortNameComposition(entity.entityId, $event)"
                  @change="finishShortNameComposition(entity.entityId, $event)"
                  @input="updateShortName(entity.entityId, $event)" />
              </label>
              <div v-if="selected.has(entity.entityId) && entity.optionalFields?.length" class="settings-entity-fields">
                <label v-for="path in entity.optionalFields" :key="path">
                  <input v-model="entityFields[entity.entityId]" :value="path" type="checkbox" />
                  {{ fieldLabel(entity.domain, path) }}
                </label>
              </div>
            </div>
          </div>
        </template>
      </section>
    </fieldset>
    <fieldset v-else :disabled="unavailable" class="settings-content">
      <div class="settings-list">
        <label class="settings-row"><span>{{ t('settings.sound') }}</span><input v-model="form.soundEnabled" class="settings-switch" type="checkbox" /></label>
        <label v-if="form.soundEnabled" class="reminder-volume">
          <span>{{ t('settings.soundVolume') }}</span><span class="reminder-volume-value">{{ form.soundVolume }}%</span>
          <input v-model.number="form.soundVolume" type="range" min="0" max="100" step="1" />
        </label>
      </div>
      <section class="settings-panel reminder-panel" aria-labelledby="reminder-automations-title">
        <h2 id="reminder-automations-title"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRobotOutline" /></svg>{{ t('settings.notificationAutomations') }}</h2>
        <p class="entity-panel-hint">{{ t('settings.notificationHint') }}</p>
        <p v-if="!loading && !loadFailed && !automations.length" class="entity-panel-hint">{{ t('settings.noNotificationAutomations') }}</p>
        <div v-if="automations.length" class="reminder-selection" role="group" :aria-label="t('settings.reminderSelection.title')">
          <button v-for="action in ['all', 'none', 'invert']" :key="action" type="button" @click="changeReminderSelection(action)">
            {{ t(`settings.reminderSelection.${action}`) }}
          </button>
        </div>
        <template v-for="item in automations" :key="item.entityId">
          <label class="settings-row">
            <svg class="settings-entity-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path :d="mdiRobotOutline" fill="currentColor" />
            </svg>
            <span class="settings-entity-text">{{ item.name }}<small>{{ item.entityId }}</small></span>
            <input v-model="item.enabled" class="settings-switch" type="checkbox" :disabled="!item.enabled && !item.deviceId" />
          </label>
          <label v-if="item.enabled && (devices.length > 1 || !devices.some(device => device.id === item.deviceId))" class="settings-row">
            <span>{{ t('settings.notificationDevice', { name: item.name }) }}</span><select v-model="item.deviceId"><option v-if="!devices.some(device => device.id === item.deviceId)" :value="item.deviceId" disabled>{{ t('settings.selectNotificationDevice') }}</option><option v-for="device in devices" :key="device.id" :value="device.id">{{ device.name }}</option></select>
          </label>
        </template>
      </section>
    </fieldset>
    <p v-if="!loading && !loadFailed && !devices.length" class="settings-caption">{{ t('settings.bindNotificationDevice') }}</p>
    <button class="install-primary" type="button" :disabled="unavailable || !dirty || !devices.length" @click="save">
      <span v-if="dirty" class="pending-edit" aria-hidden="true">✎</span> {{ t(busy ? 'settings.savingConfig' : 'settings.saveConfig') }}
    </button>
    <p v-if="dirty" class="settings-caption" role="status">{{ t('settings.unsavedConfig') }}</p>
    <p v-else-if="delivery" class="pixelmug-sync-status" role="status">{{ t(delivery === 'applied' ? 'pixelMug.synced' : 'settings.pendingConfig') }}</p>
  </section>
</template>

<style scoped>
.settings-tabs { margin-bottom: 16px; }
.settings-tabs button { display: flex; justify-content: center; align-items: center; gap: 6px; }
.settings-tabs button[aria-current] { border-color: #69aef3; }
.settings-tabs svg, .settings-panel h2 svg, .entity-filter svg { width: 18px; height: 18px; flex: 0 0 18px; color: var(--blue); }
.settings-tabs svg { color: inherit; }
.display-modes .settings-row { justify-content: flex-start; }
.display-modes small { margin-top: 2px; font-size: .79rem; }
.display-option + .display-option { border-top: 1px solid var(--border); }
.display-modes .display-interval { justify-content: space-between; padding: 0 0 10px 36px; border-top: 0; font-size: .88rem; }
.settings-panel {
  padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--panel);
}
.settings-panel + .settings-panel { margin-top: 16px; }
.reminder-panel { margin-top: 16px; }
.reminder-volume { display: grid; grid-template-columns: 1fr auto; gap: 5px 12px; padding: 8px 0 12px; border-top: 1px solid var(--border); font-size: .88rem; }
.reminder-volume input { grid-column: 1 / -1; width: 100%; margin: 0; cursor: pointer; }
.reminder-volume-value { color: var(--blue-strong); font-variant-numeric: tabular-nums; }
.reminder-selection { display: flex; flex-wrap: wrap; gap: 6px; padding-bottom: 8px; border-bottom: 1px solid var(--border); }
.reminder-selection button { flex: 1 1 auto; padding-inline: 8px; color: var(--blue-strong); font-size: .8rem; }
.settings-panel h2 {
  display: flex; align-items: center; gap: 7px; padding-bottom: 8px; margin: 0;
  border-bottom: 1px solid var(--border); font-size: 1rem;
}
.entity-panel-hint, .entity-result-count { margin: 8px 0; font-size: .82rem; }
.entity-filter { position: relative; }
.entity-filter .entity-filter-trigger {
  display: flex; align-items: center; gap: 6px; width: 100%; padding: 4px 8px 4px 4px; font-size: .85rem;
}
.entity-filter-badge {
  display: inline-flex; align-items: center; gap: 5px; padding: 5px 8px; border-radius: 7px;
  background: var(--pale-blue); font-weight: 700;
}
.entity-filter-value { min-width: 0; margin-inline-start: auto; overflow-wrap: anywhere; text-align: end; }
.entity-filter-trigger .entity-filter-chevron { color: inherit; }
.entity-filter-trigger[aria-expanded="true"] .entity-filter-chevron { transform: rotate(180deg); }
.entity-filter-options {
  position: absolute; z-index: 2; top: calc(100% - 2px); inset-inline-end: 0; width: min(100%, 240px);
  padding: 5px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel); box-shadow: 0 8px 18px #213c6629;
}
.entity-filter-options button {
  display: flex; align-items: center; gap: 9px; width: 100%; padding: 5px 8px;
  border-color: transparent; text-align: start; font-size: .85rem;
}
.entity-filter-options button[aria-pressed="true"], .entity-filter-options button:hover { background: var(--pale-blue); }
.entity-filter-options button[data-filter="type"] svg:first-child { color: #b76a00; }
.entity-filter-options button:is([data-filter="selected"], [data-filter="id"]) svg:first-child { color: #147d70; }
.entity-filter-marker { margin-inline-start: auto; }
.entity-filter-detail {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; margin-top: 8px; font-size: .85rem;
}
.entity-filter-detail :is(input, select) {
  flex: 1 1 155px; min-width: 0; width: 100%; max-width: 100%; padding: 7px 9px;
  border: 1px solid var(--border); border-radius: 8px; color: inherit; background: var(--panel);
}
.entity-results { border-top: 1px solid var(--border); }
.settings-entity-check { flex: 0 0 auto; width: 17px; height: 17px; margin: 0; }
.entity-results .settings-row { gap: 8px; }
.settings-entity-icon { flex: 0 0 auto; width: 36px; height: 36px; padding: 8px; border-radius: 10px; background: var(--pale-blue); color: var(--blue); }
.settings-entity-icon[data-tone="amber"] { background: #fff3da; color: #885500; }
.settings-entity-icon[data-tone="violet"] { background: #f0e9ff; color: #6441ad; }
.settings-entity-icon[data-tone="teal"] { background: #e2f5f4; color: #146c6e; }
.settings-entity-icon[data-tone="green"] { background: #e8f5e9; color: #256d3b; }
.settings-entity-icon[data-tone="red"] { background: #fdecec; color: #aa3434; }
.settings-entity-text { flex: 1; }
.settings-entity + .settings-entity { border-top: 1px solid var(--border); }
.settings-entity-alias { display: flex; align-items: center; gap: 12px; padding: 0 8px 10px 48px; font-size: 0.875rem; }
.settings-entity-alias small { display: block; opacity: 0.75; }
.settings-entity-alias input { width: 7em; max-width: 40%; font-family: monospace; }
.settings-entity-fields { display: flex; flex-wrap: wrap; gap: 8px 14px; padding: 0 0 10px 48px; color: var(--ink-secondary); font-size: 0.875rem; }
.settings-entity-fields label { display: inline-flex; align-items: center; gap: 4px; min-height: 28px; }
.pending-edit { margin-right: 4px; }
</style>
