<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]);
const events = ref([]);
const hours = ref(24);
const loadedAt = ref(Date.now());
const loading = ref(false);
const error = ref("");
let loadSequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });

const normalized = computed(() => states.value.map((item) => ({
  state: item.state ?? item.s,
  start: toDate(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)),
})).filter((item) => validDate(item.start)).sort((a, b) => a.start - b.start));
const segments = computed(() => {
  const start = loadedAt.value - hours.value * 3600000;
  const end = loadedAt.value;
  return normalized.value.map((item, index) => {
    const from = Math.max(start, item.start.getTime());
    const to = Math.min(end, normalized.value[index + 1]?.start.getTime() ?? end);
    return {
      ...item,
      left: `${((from - start) / (end - start)) * 100}%`,
      width: `${Math.max(0, ((to - from) / (end - start)) * 100)}%`,
      label: formatDateTime(toDate(item.state)),
    };
  }).filter((item) => Number.parseFloat(item.width) > 0);
});
const activity = computed(() => events.value.slice().reverse().map((item) => ({
  label: item.message || item.state || item.name || t("event.occurred"),
  time: toDate(item.when),
})).filter((item) => validDate(item.time)));

async function loadHistory() {
  const sequence = ++loadSequence;
  loading.value = true;
  error.value = "";
  states.value = [];
  events.value = [];
  try {
    const result = await props.load(props.entity.entityId, hours.value);
    if (sequence !== loadSequence) return;
    loadedAt.value = Date.now();
    states.value = result.states || [];
    events.value = result.events || [];
  } catch (cause) {
    if (sequence === loadSequence) error.value = cause.message || t("history.failed");
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}

function showMore() {
  if (hours.value >= 168) return;
  hours.value = 168;
  loadHistory();
}
function formatDateTime(date) {
  if (!validDate(date)) return t("state.unknown");
  return new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
}
function formatTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date); }
function validDate(date) { return !Number.isNaN(date.getTime()); }
function toDate(value) {
  if (value instanceof Date) return value;
  if (typeof value === "number") return new Date(value < 1e12 ? value * 1000 : value);
  return new Date(value);
}
</script>

<template>
  <section class="event-history-panel">
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else>
      <section class="event-history-section">
        <header><h3>{{ t('event.history') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('event.showMore') }}</button></header>
        <div v-if="segments.length" class="event-history-track" :aria-label="t('history.last24Hours')">
          <span v-for="(segment, index) in segments" :key="`${segment.start}-${index}`" :style="{ left: segment.left, width: segment.width }"><b>{{ segment.label }}</b></span>
        </div>
        <p v-else class="history-status">{{ t('history.empty') }}</p>
        <div v-if="segments.length" class="event-history-axis"><span>{{ hours >= 168 ? t('event.sevenDaysAgo') : t('event.twentyFourHoursAgo') }}</span><span>{{ t('event.now') }}</span></div>
      </section>
      <section class="event-activity-section">
        <header><h3>{{ t('event.activity') }}</h3><span>{{ t('event.showMore') }}</span></header>
        <p v-if="!activity.length" class="event-empty-activity">{{ t('event.noActivity') }}</p>
        <ol v-else class="event-activity-list"><li v-for="(item, index) in activity" :key="`${item.time}-${index}`"><i></i><strong>{{ item.label }}</strong><time>{{ formatTime(item.time) }}</time></li></ol>
      </section>
    </template>
  </section>
</template>
