<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]);
const statistics = ref([]);
const events = ref([]);
const loading = ref(false);
const error = ref("");
let loadSequence = 0;

watch(() => props.entity.entityId, loadHistory, { immediate: true });

const normalized = computed(() => states.value.map((item) => ({
  state: item.state ?? item.s,
  time: new Date(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)),
})).filter((item) => !Number.isNaN(item.time.getTime())));
const numeric = computed(() => normalized.value.length > 1 && normalized.value.every((item) => Number.isFinite(Number(item.state))));
const statisticSeries = computed(() => statistics.value.map((item) => ({ state: item.mean ?? item.state ?? item.sum, time: toDate(item.start) })).filter((item) => Number.isFinite(Number(item.state)) && !Number.isNaN(item.time.getTime())));
const chartSeries = computed(() => numeric.value ? normalized.value : statisticSeries.value);
const values = computed(() => chartSeries.value.map((item) => Number(item.state)));
const minimum = computed(() => Math.min(...values.value));
const maximum = computed(() => Math.max(...values.value));
const points = computed(() => {
  if (!chartSeries.value.length) return "";
  const items = chartSeries.value;
  const start = items[0].time.getTime();
  const duration = Math.max(1, items.at(-1).time.getTime() - start);
  const range = Math.max(.0001, maximum.value - minimum.value);
  return items.map((item) => `${((item.time.getTime() - start) / duration) * 300},${104 - ((Number(item.state) - minimum.value) / range) * 88}`).join(" ");
});
const recentChanges = computed(() => normalized.value.slice(-20).reverse());
const logbookEvents = computed(() => events.value.slice(-20).reverse().map((event) => ({ state: event.state || event.message || event.name || "—", time: toDate(event.when) })).filter((event) => !Number.isNaN(event.time.getTime())));

async function loadHistory() {
  const sequence = ++loadSequence;
  loading.value = true; error.value = "";
  states.value = []; statistics.value = []; events.value = [];
  try {
    const result = await props.load(props.entity.entityId, 24);
    if (sequence !== loadSequence) return;
    states.value = result.states || []; statistics.value = result.statistics || []; events.value = result.events || [];
  } catch (cause) {
    if (sequence === loadSequence) error.value = cause.message || t("history.failed");
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}

function formatTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "2-digit", minute: "2-digit", month: "short", day: "numeric" }).format(date); }
function displayState(state) { return t(`state.${state}`, state); }
function toDate(value) { return new Date(typeof value === "string" ? value : Number(value || 0) * 1000); }
</script>

<template>
  <section class="history-panel">
    <header><h3>{{ t('history.last24Hours') }}</h3></header>
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <p v-else-if="normalized.length === 0 && statisticSeries.length === 0 && logbookEvents.length === 0" class="history-status">{{ t('history.empty') }}</p>
    <template v-else-if="numeric || statisticSeries.length">
      <svg class="history-chart" viewBox="0 0 300 120" preserveAspectRatio="none" role="img" :aria-label="t('history.last24Hours')"><line x1="0" y1="104" x2="300" y2="104" /><polyline :points="points" /></svg>
      <div class="history-stats"><span>{{ t('history.minimum') }}<strong>{{ minimum }}</strong></span><span>{{ t('history.maximum') }}<strong>{{ maximum }}</strong></span><span>{{ t('history.latest') }}<strong>{{ values.at(-1) }}</strong></span></div>
    </template>
    <ol v-else class="history-timeline"><li v-for="(item, index) in logbookEvents.length ? logbookEvents : recentChanges" :key="`${item.time}-${index}`"><i></i><strong>{{ displayState(item.state) }}</strong><time>{{ formatTime(item.time) }}</time></li></ol>
  </section>
</template>
