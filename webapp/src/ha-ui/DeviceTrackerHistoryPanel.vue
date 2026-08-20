<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { deviceTrackerColor, deviceTrackerState } from "./deviceTrackerPresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]), events = ref([]), hours = ref(24), loadedAt = ref(Date.now()), loading = ref(false), error = ref("");
let loadSequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });
const normalized = computed(() => states.value.map((item) => ({ state: String(item.state ?? item.s ?? "unknown"), time: toDate(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)) })).filter((item) => validDate(item.time)).sort((a, b) => a.time - b.time));
const changes = computed(() => normalized.value.filter((item, index, list) => index === 0 || item.state !== list[index - 1].state));
const segments = computed(() => {
  const start = loadedAt.value - hours.value * 3_600_000, end = loadedAt.value;
  return changes.value.map((item, index) => {
    const from = index === 0 ? start : Math.max(start, item.time.getTime());
    const to = Math.min(end, changes.value[index + 1]?.time.getTime() ?? end);
    return { ...item, left: `${((from - start) / (end - start)) * 100}%`, width: `${Math.max(0, ((to - from) / (end - start)) * 100)}%`, duration: to - from };
  }).filter((item) => Number.parseFloat(item.width) > 0);
});
const activity = computed(() => events.value.slice(-30).reverse().map((event) => ({ state: String(event.state || event.message || "unknown"), time: toDate(event.when) })).filter((item) => validDate(item.time)));
const axis = computed(() => Array.from({ length: 6 }, (_, index) => {
  const time = new Date(loadedAt.value - hours.value * 3_600_000 + index * hours.value * 3_600_000 / 5);
  return index === 1 && hours.value >= 24 ? new Intl.DateTimeFormat(locale.value, { month: "short", day: "numeric" }).format(time) : new Intl.DateTimeFormat(locale.value, { hour: "numeric" }).format(time);
}));

async function loadHistory() {
  const sequence = ++loadSequence;
  loading.value = true; error.value = ""; states.value = []; events.value = [];
  try {
    const result = await props.load(props.entity.entityId, hours.value);
    if (sequence === loadSequence) { loadedAt.value = Date.now(); states.value = result.states || []; events.value = result.events || []; }
  } catch (cause) {
    if (sequence === loadSequence) error.value = cause.message || t("history.failed");
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}
function showMore() { if (hours.value < 168) { hours.value = 168; loadHistory(); } }
function label(state) { return deviceTrackerState(props.entity, t, state); }
function color(state) { return deviceTrackerColor({ ...props.entity, available: state !== "unavailable" }, state); }
function formatTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date); }
function tooltip(segment) { return `${label(segment.state)} · ${formatTime(segment.time)} · ${Math.round(segment.duration / 60000)} min`; }
function validDate(date) { return !Number.isNaN(date.getTime()); }
function toDate(value) { return new Date(typeof value === "number" && value < 1e12 ? value * 1000 : value); }
</script>

<template>
  <section class="text-history-panel device-tracker-history-panel">
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else>
      <section class="text-history-section">
        <header><h3>{{ t('text.history') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('text.showMore') }}</button></header>
        <div v-if="segments.length" class="text-history-track device-tracker-history-track"><span v-for="(segment, index) in segments" :key="`${segment.time}-${index}`" :title="tooltip(segment)" :style="{ left: segment.left, width: segment.width, background: color(segment.state) }"><b>{{ label(segment.state) }}</b></span></div>
        <p v-else class="history-status">{{ t('history.empty') }}</p>
        <div v-if="segments.length" class="text-history-axis"><span v-for="(item, index) in axis" :key="index">{{ item }}</span></div>
      </section>
      <section class="text-activity-section">
        <header><h3>{{ t('text.activity') }}</h3><span>{{ t('text.showMore') }}</span></header>
        <p v-if="!activity.length" class="history-status">{{ t('text.noActivity') }}</p>
        <ol v-else class="text-activity-list"><li v-for="(item, index) in activity" :key="`${item.time}-${index}`"><i :style="{ background: color(item.state) }"></i><strong>{{ label(item.state) }}</strong><time>{{ formatTime(item.time) }}</time></li></ol>
      </section>
    </template>
  </section>
</template>
