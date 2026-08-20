<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { formatNumberValue, numberHistoryTimeRange } from "./numberPresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]);
const hours = ref(24);
const loadedAt = ref(Date.now());
const loading = ref(false);
const error = ref("");
let loadSequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });

const points = computed(() => states.value.map((item) => ({
  value: Number(item.state ?? item.s),
  time: toDate(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)),
})).filter((item) => Number.isFinite(item.value) && !Number.isNaN(item.time.getTime())).sort((a, b) => a.time - b.time));
const capability = computed(() => props.entity.capabilities?.value || {});
const graphMin = computed(() => {
  const value = Math.min(...points.value.map((item) => item.value), Number(capability.value.min));
  return Number.isFinite(value) ? Math.floor(value / 10) * 10 : 0;
});
const graphMax = computed(() => {
  const value = Math.max(...points.value.map((item) => item.value), Number(capability.value.max));
  return Number.isFinite(value) ? Math.ceil(value / 10) * 10 : 100;
});
const range = computed(() => Math.max(1, graphMax.value - graphMin.value));
const timeRange = computed(() => numberHistoryTimeRange(points.value, loadedAt.value, hours.value));
const plotPoints = computed(() => points.value.map((item) => ({
  ...item,
  x: 50 + Math.max(0, Math.min(1, (item.time.getTime() - timeRange.value.start) / timeRange.value.span)) * 650,
  y: 225 - ((item.value - graphMin.value) / range.value) * 195,
})));
const linePath = computed(() => {
  const path = plotPoints.value.reduce((value, item, index) => index === 0 ? `M ${item.x} ${item.y}` : `${value} H ${item.x} V ${item.y}`, "");
  return path ? `${path} H 700` : "";
});
const yTicks = computed(() => Array.from({ length: 6 }, (_, index) => graphMin.value + range.value * index / 5).reverse());
const activity = computed(() => points.value.slice().reverse().slice(0, 30));
const unit = computed(() => capability.value.unit ?? props.entity.attributes?.unit_of_measurement ?? "");
const xTicks = computed(() => Array.from({ length: 6 }, (_, index) => {
  const ratio = index / 5;
  return { x: 50 + ratio * 650, time: new Date(timeRange.value.start + ratio * timeRange.value.span) };
}));

async function loadHistory() {
  const sequence = ++loadSequence;
  loading.value = true; error.value = ""; states.value = [];
  try {
    const result = await props.load(props.entity.entityId, hours.value);
    if (sequence !== loadSequence) return;
    loadedAt.value = Date.now();
    states.value = result.states || [];
  } catch (cause) {
    if (sequence === loadSequence) error.value = cause.message || t("history.failed");
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}
function showMore() { if (hours.value < 168) { hours.value = 168; loadHistory(); } }
function tickY(value) { return 225 - ((value - graphMin.value) / range.value) * 195; }
function formatValue(value) { return formatNumberValue(props.entity, locale.value, value); }
function formatTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date); }
function formatAxisTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit", ...(timeRange.value.span <= 10 * 60000 ? { second: "2-digit" } : {}) }).format(date); }
function toDate(value) { return new Date(typeof value === "number" && value < 1e12 ? value * 1000 : value); }
</script>

<template>
  <section class="number-history-panel">
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else>
      <section class="number-history-section">
        <header><h3>{{ t('number.history') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('number.showMore') }}</button></header>
        <p v-if="!points.length" class="history-status">{{ t('history.empty') }}</p>
        <svg v-else class="number-history-chart" viewBox="0 0 720 250" preserveAspectRatio="none" role="img" :aria-label="t('number.history')">
          <g class="number-grid"><line v-for="tick in yTicks" :key="tick" x1="50" :y1="tickY(tick)" x2="700" :y2="tickY(tick)" /></g>
          <g class="number-axis-labels"><text v-for="tick in yTicks" :key="tick" x="43" :y="tickY(tick) + 4">{{ Math.round(tick * 10) / 10 }}</text></g>
          <text v-if="unit" class="number-chart-unit" x="50" y="16">{{ unit }}</text>
          <g class="number-x-labels"><text v-for="tick in xTicks" :key="tick.x" :x="tick.x" y="246">{{ formatAxisTime(tick.time) }}</text></g>
          <path :d="linePath" />
          <circle v-for="(item, index) in plotPoints" :key="index" :cx="item.x" :cy="item.y" r="3" />
        </svg>
      </section>
      <section class="number-activity-section">
        <header><h3>{{ t('number.activity') }}</h3><span>{{ t('number.showMore') }}</span></header>
        <p v-if="!activity.length" class="history-status">{{ t('number.noActivity') }}</p>
        <ol v-else class="number-activity-list"><li v-for="(item, index) in activity" :key="`${item.time}-${index}`"><i></i><strong>{{ formatValue(item.value) }}</strong><time>{{ formatTime(item.time) }}</time></li></ol>
      </section>
    </template>
  </section>
</template>
