<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";

const props = defineProps({ entity: { type: Object, required: true }, load: { type: Function, required: true } });
const { t, locale } = useI18n();
const states = ref([]);
const events = ref([]);
const loading = ref(false);
const error = ref("");
const loadedAt = ref(Date.now());
let loadSequence = 0;

watch(() => [props.entity.entityId, props.entity.state], loadHistory, { immediate: true });

const statePresses = computed(() => states.value.map((item) => ({
  time: toDate(item.last_changed || item.last_updated || ((item.lc ?? item.lu) * 1000)),
})).filter((item) => validDate(item.time)));
const eventPresses = computed(() => events.value.map((event) => ({ time: toDate(event.when) })).filter((item) => validDate(item.time)));
const presses = computed(() => dedupe(eventPresses.value.length ? eventPresses.value : statePresses.value).sort((a, b) => b.time - a.time).slice(0, 20));
const historyMarkers = computed(() => presses.value.map((item) => ({
  ...item,
  left: `${Math.max(0, Math.min(100, ((item.time.getTime() - (loadedAt.value - 86400000)) / 86400000) * 100))}%`,
})));
const activityDate = computed(() => presses.value.length ? new Intl.DateTimeFormat(locale.value, { weekday: "long", year: "numeric", month: "long", day: "numeric" }).format(presses.value[0].time) : "");

async function loadHistory() {
  const sequence = ++loadSequence;
  loading.value = true;
  error.value = "";
  states.value = [];
  events.value = [];
  try {
    const result = await props.load(props.entity.entityId, 24);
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

function dedupe(items) {
  const seen = new Set();
  return items.filter((item) => {
    const key = Math.round(item.time.getTime() / 1000);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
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
  <section class="button-history-panel">
    <p v-if="loading" class="history-status">{{ t('history.loading') }}</p>
    <p v-else-if="error" class="history-status error">{{ error }}</p>
    <template v-else>
      <section class="button-history-section">
        <h3>{{ t('button.history') }}</h3>
        <div class="button-history-track" :aria-label="t('history.last24Hours')">
          <i v-for="(item, index) in historyMarkers" :key="`${item.time}-${index}`" :style="{ left: item.left }"></i>
        </div>
        <div class="button-history-axis"><span>{{ t('button.twentyFourHoursAgo') }}</span><span>{{ t('button.now') }}</span></div>
      </section>
      <section class="button-activity-section">
        <h3>{{ t('button.activity') }}</h3>
        <p v-if="!presses.length" class="history-status">{{ t('history.empty') }}</p>
        <template v-else>
          <strong class="button-activity-date">{{ activityDate }}</strong>
          <ol class="button-activity-list">
            <li v-for="(item, index) in presses" :key="`${item.time}-${index}`">
              <i></i><strong>{{ t('button.pressed') }}</strong><time>{{ formatTime(item.time) }}</time>
            </li>
          </ol>
        </template>
      </section>
    </template>
  </section>
</template>
