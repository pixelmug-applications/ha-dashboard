<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]);
const hours = ref(24);
const loadedAt = ref(Date.now());
const loading = ref(false);
const error = ref("");
let loadSequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });
const normalized = computed(() => states.value.map((item) => ({ value: String(item.state ?? item.s ?? ""), time: toDate(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)) })).filter((item) => validDate(item.time)).sort((a, b) => a.time - b.time));
const changes = computed(() => normalized.value.filter((item, index, list) => index === 0 || item.value !== list[index - 1].value));
const segments = computed(() => {
  const start = loadedAt.value - hours.value * 3_600_000;
  const end = loadedAt.value;
  return changes.value.map((item, index) => {
    const from = Math.max(start, item.time.getTime());
    const to = Math.min(end, changes.value[index + 1]?.time.getTime() ?? end);
    return { ...item, left: `${((from - start) / (end - start)) * 100}%`, width: `${Math.max(0, ((to - from) / (end - start)) * 100)}%`, color: stateColor(item.value) };
  }).filter((item) => Number.parseFloat(item.width) > 0);
});
const activity = computed(() => changes.value.slice(1).reverse().slice(0, 30));
const activityDate = computed(() => activity.value.length ? new Intl.DateTimeFormat(locale.value, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(activity.value[0].time) : "");
const axis = computed(() => Array.from({ length: 7 }, (_, index) => {
  const time = new Date(loadedAt.value - hours.value * 3_600_000 + index * hours.value * 3_600_000 / 6);
  return index === 3 && hours.value >= 24 ? new Intl.DateTimeFormat(locale.value, { month: "short", day: "numeric" }).format(time) : new Intl.DateTimeFormat(locale.value, { hour: "numeric" }).format(time);
}));

async function loadHistory() {
  const sequence = ++loadSequence; loading.value = true; error.value = ""; states.value = [];
  try {
    const result = await props.load(props.entity.entityId, hours.value);
    if (sequence !== loadSequence) return;
    loadedAt.value = Date.now(); states.value = result.states || [];
  } catch (cause) { if (sequence === loadSequence) error.value = cause.message || t("history.failed"); }
  finally { if (sequence === loadSequence) loading.value = false; }
}
function showMore() { if (hours.value < 168) { hours.value = 168; loadHistory(); } }
function stateColor(value) {
  const colors = ["#f8c34d", "#ff6f5e", "#70c6b4", "#6f91e8", "#a35ee8", "#ed7ead"];
  let hash = 0; for (const character of value) hash = ((hash << 5) - hash + character.charCodeAt(0)) | 0;
  return colors[Math.abs(hash) % colors.length];
}
function activityLabel(value) { return value ? value.charAt(0).toLocaleUpperCase(locale.value) + value.slice(1) : value; }
function formatTime(date) { return new Intl.DateTimeFormat(locale.value, { hour: "numeric", minute: "2-digit", second: "2-digit" }).format(date); }
function validDate(date) { return !Number.isNaN(date.getTime()); }
function toDate(value) { return new Date(typeof value === "number" && value < 1e12 ? value * 1000 : value); }
</script>

<template>
  <section class="select-history-panel">
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p><p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else>
      <section class="select-history-section"><header><h3>{{ t('select.history') }}</h3><button type="button" :disabled="hours >= 168" @click="showMore">{{ t('select.showMore') }}</button></header><div v-if="segments.length" class="select-history-track"><span v-for="(segment, index) in segments" :key="`${segment.time}-${index}`" :style="{ left: segment.left, width: segment.width, background: segment.color }"><b>{{ segment.value }}</b></span></div><p v-else class="history-status">{{ t('history.empty') }}</p><div v-if="segments.length" class="select-history-axis"><span v-for="(label, index) in axis" :key="index">{{ label }}</span></div></section>
      <section class="select-activity-section"><header><h3>{{ t('select.activity') }}</h3><span>{{ t('select.showMore') }}</span></header><p v-if="!activity.length" class="select-empty-activity">{{ t('select.noActivity') }}</p><template v-else><strong class="select-activity-date">{{ activityDate }}</strong><ol class="select-activity-list"><li v-for="(item, index) in activity" :key="`${item.time}-${index}`"><i :style="{ background: stateColor(item.value) }"></i><strong>{{ activityLabel(item.value) }}</strong><time>{{ formatTime(item.time) }}</time></li></ol></template></section>
    </template>
  </section>
</template>
