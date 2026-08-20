<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { buildSensorSeries, formatSensorValue, sensorModel, sensorStateChanges } from "./sensorPresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true }, unitOverride: { type: String, default: "" }, plainState: Boolean });
const { t, locale } = useI18n();
const states = ref([]);
const statistics = ref([]);
const events = ref([]);
const hours = ref(24);
const loadedEnd = ref(Date.now());
const loading = ref(false);
const error = ref("");
const hoverIndex = ref(-1);
let sequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });

const model = computed(() => sensorModel(props.entity));
const numeric = computed(() => !["state", "temporal"].includes(model.value));
const series = computed(() => buildSensorSeries(props.entity, states.value, statistics.value));
const startTime = computed(() => loadedEnd.value - hours.value * 3_600_000);
const unit = computed(() => props.unitOverride || props.entity.capabilities?.measurement?.unit || props.entity.attributes?.unit_of_measurement || "");
const values = computed(() => series.value.map((point) => point.value).filter(Number.isFinite));
const bounds = computed(() => {
  if (!values.value.length) return { min: 0, max: 1 };
  let min = Math.min(...values.value), max = Math.max(...values.value);
  if (min === max) { const padding = Math.max(Math.abs(min) * .02, .5); min -= padding; max += padding; }
  else { const padding = (max - min) * .08; min -= padding; max += padding; }
  return { min, max };
});
const plot = { left: 58, right: 712, top: 28, bottom: 258 };
const chartPoints = computed(() => series.value.map((point) => ({ ...point, x: xFor(point.time), y: yFor(point.value) })));
const path = computed(() => chartPoints.value.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(" "));
const yTicks = computed(() => Array.from({ length: 5 }, (_, index) => { const ratio = index / 4; const value = bounds.value.max - (bounds.value.max - bounds.value.min) * ratio; return { y: plot.top + (plot.bottom - plot.top) * ratio, value }; }));
const xTicks = computed(() => Array.from({ length: 7 }, (_, index) => { const ratio = index / 6; const time = new Date(startTime.value + (loadedEnd.value - startTime.value) * ratio); return { x: plot.left + (plot.right - plot.left) * ratio, label: formatAxisTime(time, index) }; }));
const hover = computed(() => chartPoints.value[hoverIndex.value]);
const stateChanges = computed(() => sensorStateChanges(states.value));
const logbookActivity = computed(() => events.value.map((event) => ({
  state: String(event.state ?? event.message ?? "unknown"),
  time: new Date(Number(event.when) < 1e12 ? Number(event.when) * 1000 : event.when),
})).filter((item) => !Number.isNaN(item.time.getTime())).slice(-30).reverse());
const segments = computed(() => stateChanges.value.map((item, index) => {
  const from = Math.max(startTime.value, index ? item.time.getTime() : startTime.value);
  const to = Math.min(loadedEnd.value, stateChanges.value[index + 1]?.time.getTime() ?? loadedEnd.value);
  return { ...item, left: `${(from - startTime.value) / (loadedEnd.value - startTime.value) * 100}%`, width: `${Math.max(0, (to - from) / (loadedEnd.value - startTime.value) * 100)}%` };
}).filter((item) => Number.parseFloat(item.width) > 0));

async function loadHistory() {
  const current = ++sequence; loading.value = true; error.value = ""; hoverIndex.value = -1;
  try {
    const result = await props.load(props.entity.entityId, hours.value);
    if (current !== sequence) return;
    states.value = result.states || []; statistics.value = result.statistics || []; events.value = result.events || []; loadedEnd.value = Date.now();
  } catch (cause) { if (current === sequence) error.value = cause.message || t("history.failed"); }
  finally { if (current === sequence) loading.value = false; }
}
function showMore() { if (hours.value < 168) { hours.value = 168; loadHistory(); } }
function xFor(time) { return plot.left + Math.max(0, Math.min(1, (time.getTime() - startTime.value) / (loadedEnd.value - startTime.value))) * (plot.right - plot.left); }
function yFor(value) { return plot.bottom - (value - bounds.value.min) / (bounds.value.max - bounds.value.min) * (plot.bottom - plot.top); }
function pointer(event) {
  if (!chartPoints.value.length) return;
  const box = event.currentTarget.getBoundingClientRect();
  const x = (event.clientX - box.left) / box.width * 720;
  hoverIndex.value = chartPoints.value.reduce((best, point, index) => Math.abs(point.x - x) < Math.abs(chartPoints.value[best].x - x) ? index : best, 0);
}
function stateLabel(state) {
  if (props.plainState) return String(state);
  const measurement = { ...(props.entity.capabilities?.measurement || {}), value: state };
  return formatSensorValue({ ...props.entity, state, available: !["unknown", "unavailable"].includes(state), capabilities: { ...props.entity.capabilities, measurement } }, locale.value, t);
}
function stateColor(state) { let hash = 0; for (const char of state) hash = (hash * 31 + char.charCodeAt(0)) >>> 0; return ["#6f9cdd", "#43ad97", "#a35ee8", "#ed6959", "#f5be48", "#41a6b8"][hash % 6]; }
function formatAxisTime(date, index) { return new Intl.DateTimeFormat(locale.value, index === 3 ? { month: "short", day: "numeric" } : { hour: "numeric" }).format(date); }
function formatDate(date) { return new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date); }
function formatNumber(value) { return Number(value).toLocaleString(locale.value, { maximumFractionDigits: 3 }); }
function pointRows(point) {
  if (["measurement", "measurement_angle"].includes(model.value)) return [["min", point.min], ["mean", point.mean ?? point.value], ["max", point.max]];
  if (["total", "total_increasing"].includes(model.value)) return [["change", point.change], ["sum", point.sum ?? point.value]];
  return [["value", point.value]];
}
</script>

<template>
  <section class="sensor-history-panel">
    <header><div><h3>{{ t('sensor.history') }}</h3><p v-if="numeric && statistics.length">{{ hours <= 24 ? t('sensor.fiveMinuteAggregated') : t('sensor.hourlyAggregated') }}</p></div><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('sensor.showMore') }}</button></header>
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else-if="numeric">
      <p v-if="!series.length" class="history-status">{{ t('history.empty') }}</p>
      <div v-else class="sensor-chart-wrap">
        <svg class="sensor-history-chart" viewBox="0 0 720 286" preserveAspectRatio="none" role="img" :aria-label="t('sensor.history')" @pointermove="pointer" @pointerleave="hoverIndex = -1">
          <g class="sensor-chart-grid"><line v-for="tick in yTicks" :key="`y-${tick.y}`" :x1="plot.left" :x2="plot.right" :y1="tick.y" :y2="tick.y" /><line v-for="tick in xTicks" :key="`x-${tick.x}`" :x1="tick.x" :x2="tick.x" :y1="plot.top" :y2="plot.bottom" /></g>
          <g class="sensor-y-labels"><text v-for="tick in yTicks" :key="tick.y" :x="plot.left - 8" :y="tick.y + 4">{{ formatNumber(tick.value) }}</text><text class="sensor-unit" :x="plot.left" y="18">{{ unit }}</text></g>
          <path :d="path" />
          <circle v-if="chartPoints.length === 1" class="sensor-single-point" :cx="chartPoints[0].x" :cy="chartPoints[0].y" r="4" />
          <g v-if="hover" class="sensor-chart-hover"><line :x1="hover.x" :x2="hover.x" :y1="plot.top" :y2="plot.bottom" /><circle :cx="hover.x" :cy="hover.y" r="4" /></g>
          <g class="sensor-x-labels"><text v-for="tick in xTicks" :key="tick.x" :x="tick.x" y="280">{{ tick.label }}</text></g>
        </svg>
        <div v-if="hover" class="sensor-chart-tooltip" :style="{ left: `${Math.max(8, Math.min(68, hover.x / 720 * 100 - 16))}%` }"><strong>{{ formatDate(hover.time) }}</strong><span v-for="row in pointRows(hover).filter((row) => row[1] != null)" :key="row[0]"><b>{{ t(`sensor.${row[0]}`) }}:</b> {{ formatNumber(row[1]) }}{{ unit ? ` ${unit}` : '' }}</span></div>
      </div>
      <section class="sensor-activity"><header><h3>{{ t('sensor.activity') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('sensor.showMore') }}</button></header><p v-if="!logbookActivity.length" class="history-status">{{ t('sensor.noActivity') }}</p><ol v-else><li v-for="item in logbookActivity" :key="`${item.time}-${item.state}`"><i :style="{ background: stateColor(item.state) }"></i><strong>{{ stateLabel(item.state) }}</strong><time>{{ formatDate(item.time) }}</time></li></ol></section>
    </template>
    <template v-else>
      <div v-if="segments.length" class="sensor-state-track"><span v-for="segment in segments" :key="`${segment.time}-${segment.state}`" :style="{ left: segment.left, width: segment.width, background: stateColor(segment.state) }"><b>{{ stateLabel(segment.state) }}</b></span></div>
      <p v-else class="history-status">{{ t('history.empty') }}</p>
      <div v-if="segments.length" class="sensor-state-axis"><span v-for="tick in xTicks" :key="tick.x">{{ tick.label }}</span></div>
      <section class="sensor-activity"><header><h3>{{ t('sensor.activity') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('sensor.showMore') }}</button></header><p v-if="!stateChanges.length" class="history-status">{{ t('sensor.noActivity') }}</p><ol v-else><li v-for="item in [...stateChanges].reverse().slice(0, 20)" :key="`${item.time}-${item.state}`"><i :style="{ background: stateColor(item.state) }"></i><strong>{{ stateLabel(item.state) }}</strong><time>{{ formatDate(item.time) }}</time></li></ol></section>
    </template>
  </section>
</template>
