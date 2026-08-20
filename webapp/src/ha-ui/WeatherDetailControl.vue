<script setup>
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";
import { extractForecast, weatherColor, weatherIcon } from "./weatherPresentation.js";

const props = defineProps({
  entity: { type: Object, required: true },
  loadForecast: { type: Function, required: true },
});

const { t, locale } = useI18n();
const forecasts = reactive({});
const selected = ref("daily");
const loading = ref(false);
const error = ref("");
let requestId = 0;

const weather = computed(() => props.entity.capabilities?.weather || {});
const supportedTypes = computed(() => props.entity.capabilities?.forecast?.types || []);
const tabs = computed(() => {
  const result = [];
  if (supportedTypes.value.includes("daily")) result.push({ id: "daily", type: "daily" });
  else if (supportedTypes.value.includes("twice_daily")) result.push({ id: "daily", type: "twice_daily" });
  if (supportedTypes.value.includes("hourly")) result.push({ id: "hourly", type: "hourly" });
  return result;
});
const activeTab = computed(() => tabs.value.find((tab) => tab.id === selected.value) || tabs.value[0]);
const items = computed(() => (forecasts[activeTab.value?.type] || []).slice(0, selected.value === "hourly" ? 8 : 5));
const dailyToday = computed(() => forecasts.daily?.[0] || forecasts.twice_daily?.[0]);
const condition = computed(() => weather.value.condition || props.entity.state);
const conditionText = computed(() => t(`state.${condition.value}`, condition.value));
const currentTemperature = computed(() => weather.value.temperature ?? props.entity.attributes?.temperature);
const temperatureUnit = computed(() => weather.value.temperatureUnit || props.entity.attributes?.temperature_unit || "°C");

watch(() => `${props.entity.entityId}:${supportedTypes.value.join(",")}`, () => {
  requestId += 1;
  Object.keys(forecasts).forEach((key) => delete forecasts[key]);
  selected.value = tabs.value[0]?.id || "daily";
  error.value = "";
  if (tabs.value[0]) fetchForecast(tabs.value[0].type);
}, { immediate: true });

async function fetchForecast(type, force = false) {
  if (!type || (!force && forecasts[type])) return;
  const currentRequest = ++requestId;
  loading.value = true;
  error.value = "";
  try {
    const result = await props.loadForecast(props.entity, type);
    if (currentRequest !== requestId) return;
    forecasts[type] = extractForecast(result, props.entity.entityId);
  } catch (cause) {
    if (currentRequest !== requestId) return;
    error.value = cause?.message || t("weather.forecastFailed");
  } finally {
    if (currentRequest === requestId) loading.value = false;
  }
}

function selectTab(tab) {
  selected.value = tab.id;
  fetchForecast(tab.type);
}

function number(value) {
  return value == null || value === "" || Number.isNaN(Number(value)) ? undefined : Number(value);
}

function formatNumber(value, maximumFractionDigits = 1) {
  const parsed = number(value);
  return parsed == null ? "—" : new Intl.NumberFormat(locale.value, { maximumFractionDigits }).format(parsed);
}

function temperature(value) {
  const parsed = number(value);
  return parsed == null ? "—" : `${formatNumber(parsed)}°`;
}

function forecastLabel(item, index) {
  const date = new Date(item.datetime);
  if (Number.isNaN(date.getTime())) return "";
  if (selected.value === "hourly") {
    if (index === 0) return new Intl.DateTimeFormat(locale.value, { weekday: "short" }).format(date);
    return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit" }).format(date);
  }
  return new Intl.DateTimeFormat(locale.value, { weekday: "short" }).format(date);
}

function observationLabel() {
  const date = new Date(props.entity.lastUpdated);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const day = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  if (day === start) return t("weather.today");
  if (day === start - 86400000) return t("weather.yesterday");
  return new Intl.DateTimeFormat(locale.value, { month: "short", day: "numeric" }).format(date);
}
</script>

<template>
  <section class="weather-detail" :style="{ '--weather-color': weatherColor(condition) }">
    <div class="weather-summary">
      <MdiIcon class="weather-main-icon" :icon="weatherIcon(condition)" :size="72" />
      <div class="weather-condition"><strong>{{ conditionText }}</strong><span>{{ observationLabel() }}</span></div>
      <div class="weather-temperature"><strong>{{ formatNumber(currentTemperature) }}<small>{{ temperatureUnit }}</small></strong><span v-if="dailyToday">{{ temperature(dailyToday.temperature) }} / {{ temperature(dailyToday.templow) }}</span></div>
    </div>

    <dl class="weather-metrics">
      <div v-if="number(weather.pressure) != null"><dt><MdiIcon icon="mdi:gauge" :size="22" />{{ t('weather.pressure') }}</dt><dd>{{ formatNumber(weather.pressure, 0) }} {{ weather.pressureUnit || '' }}</dd></div>
      <div v-if="number(weather.humidity) != null"><dt><MdiIcon icon="mdi:water-percent" :size="22" />{{ t('weather.humidity') }}</dt><dd>{{ formatNumber(weather.humidity, 0) }}%</dd></div>
      <div v-if="number(weather.windSpeed) != null"><dt><MdiIcon icon="mdi:weather-windy" :size="24" />{{ t('weather.windSpeed') }}</dt><dd>{{ formatNumber(weather.windSpeed) }} {{ weather.windSpeedUnit || '' }}</dd></div>
    </dl>

    <div class="weather-forecast-heading">{{ t('weather.forecast') }}</div>
    <template v-if="tabs.length">
      <nav class="weather-forecast-tabs" :aria-label="t('weather.forecast')">
        <button v-for="tab in tabs" :key="tab.id" type="button" :class="{ active: selected === tab.id }" @click="selectTab(tab)">{{ t(`weather.${tab.id}`) }}</button>
      </nav>
      <div v-if="loading && !items.length" class="weather-forecast-status">{{ t('weather.loading') }}</div>
      <div v-else-if="error" class="weather-forecast-status error"><span>{{ error }}</span><button type="button" @click="fetchForecast(activeTab?.type, true)">{{ t('weather.retry') }}</button></div>
      <div v-else-if="items.length" class="weather-forecast-list">
        <div v-for="(item, index) in items" :key="`${item.datetime || index}:${index}`" class="weather-forecast-item">
          <span>{{ forecastLabel(item, index) }}</span>
          <MdiIcon :icon="weatherIcon(item.condition)" :size="42" :style="{ color: weatherColor(item.condition) }" />
          <strong>{{ temperature(item.temperature) }}<small v-if="selected === 'daily' && number(item.templow) != null">{{ temperature(item.templow) }}</small></strong>
        </div>
      </div>
      <div v-else class="weather-forecast-status">{{ t('weather.empty') }}</div>
    </template>
    <div v-else class="weather-forecast-status">{{ t('weather.unsupported') }}</div>
  </section>
</template>
