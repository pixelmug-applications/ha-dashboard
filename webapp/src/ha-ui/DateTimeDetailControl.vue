<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";
import { parseDateTimeValue } from "./dateTimePresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, busy: Boolean, canSet: Boolean });
const emit = defineEmits(["call"]);
const { locale, t } = useI18n();
const current = ref(new Date());
const pickerOpen = ref(false);
const draft = ref("");
const visibleYear = ref(new Date().getFullYear());
const visibleMonth = ref(new Date().getMonth());

watch(() => props.entity.capabilities?.value?.value ?? props.entity.state, (value) => {
  const parsed = parseDateTimeValue(value);
  if (parsed) current.value = parsed;
}, { immediate: true });

const disabled = computed(() => props.busy || !props.canSet || !props.entity.available);
const uses12Hour = computed(() => Boolean(new Intl.DateTimeFormat(locale.value, { hour: "numeric" }).resolvedOptions().hour12));
const dateField = computed(() => new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "numeric", day: "numeric" }).format(current.value));
const hour = computed(() => uses12Hour.value ? (current.value.getHours() % 12 || 12) : current.value.getHours());
const minute = computed(() => String(current.value.getMinutes()).padStart(2, "0"));
const period = computed(() => current.value.getHours() >= 12 ? "PM" : "AM");
const selectedDate = computed(() => parseDraftDate(draft.value));
const selectedYear = computed(() => selectedDate.value?.getFullYear() || visibleYear.value);
const selectedLabel = computed(() => selectedDate.value ? new Intl.DateTimeFormat(locale.value, { month: "short", day: "numeric", year: "numeric" }).format(selectedDate.value) : "");
const monthLabel = computed(() => new Intl.DateTimeFormat(locale.value, { month: "long", year: "numeric" }).format(new Date(visibleYear.value, visibleMonth.value, 1)));
const weekdays = computed(() => Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale.value, { weekday: "narrow" }).format(new Date(2021, 7, index + 1))));
const calendarDays = computed(() => {
  const leading = new Date(visibleYear.value, visibleMonth.value, 1).getDay();
  const count = new Date(visibleYear.value, visibleMonth.value + 1, 0).getDate();
  return [...Array.from({ length: leading }, () => null), ...Array.from({ length: count }, (_, index) => index + 1)];
});

function dateValue(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function parseDraftDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return match ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])) : undefined;
}
function openDatePicker() {
  if (disabled.value) return;
  draft.value = dateValue(current.value);
  visibleYear.value = current.value.getFullYear();
  visibleMonth.value = current.value.getMonth();
  pickerOpen.value = true;
}
function moveMonth(offset) {
  const next = new Date(visibleYear.value, visibleMonth.value + offset, 1);
  visibleYear.value = next.getFullYear();
  visibleMonth.value = next.getMonth();
}
function choose(day) { draft.value = dateValue(new Date(visibleYear.value, visibleMonth.value, day)); }
function isSelected(day) {
  const selected = selectedDate.value;
  return Boolean(day && selected && selected.getFullYear() === visibleYear.value && selected.getMonth() === visibleMonth.value && selected.getDate() === day);
}
function cancelDate() { pickerOpen.value = false; }
function confirmDate() {
  const selected = selectedDate.value;
  if (!selected || disabled.value) return;
  const next = new Date(current.value);
  next.setFullYear(selected.getFullYear(), selected.getMonth(), selected.getDate());
  submit(next);
  pickerOpen.value = false;
}
function changeTime(event) {
  if (disabled.value) return;
  const form = event.currentTarget.form;
  let nextHour = Math.max(uses12Hour.value ? 1 : 0, Math.min(uses12Hour.value ? 12 : 23, Number(form.elements.hour.value)));
  const nextMinute = Math.max(0, Math.min(59, Number(form.elements.minute.value)));
  if (uses12Hour.value) nextHour = (nextHour % 12) + (form.elements.period.value === "PM" ? 12 : 0);
  const next = new Date(current.value);
  next.setHours(nextHour, nextMinute, 0, 0);
  submit(next);
}
function submit(next) {
  current.value = next;
  emit("call", "setValue", { datetime: next.toISOString() });
}
</script>

<template>
  <section class="datetime-detail-control">
    <button class="datetime-date-field" type="button" :disabled="disabled" @click="openDatePicker">
      <span>{{ dateField }}</span><MdiIcon icon="mdi:calendar-blank" :size="26" />
    </button>
    <form class="datetime-time-field" @submit.prevent>
      <label><small>hh</small><input name="hour" type="number" :value="hour" :min="uses12Hour ? 1 : 0" :max="uses12Hour ? 12 : 23" :disabled="disabled" @change="changeTime" /></label>
      <b>:</b>
      <label><small>mm</small><input name="minute" type="number" :value="minute" min="0" max="59" :disabled="disabled" @change="changeTime" /></label>
      <select v-if="uses12Hour" name="period" :value="period" :disabled="disabled" @change="changeTime"><option>AM</option><option>PM</option></select>
      <input v-else name="period" type="hidden" value="AM" />
    </form>
  </section>

  <Teleport to="body">
    <div v-if="pickerOpen" class="date-picker-backdrop" @click.self="cancelDate">
      <section class="date-picker-dialog" role="dialog" aria-modal="true" :aria-label="t('domain.datetime', 'Date and time')">
        <header class="date-picker-selection">
          <button type="button" :aria-label="t('action.cancel')" @click="cancelDate"><MdiIcon icon="mdi:close" :size="28" /></button>
          <div><small>{{ selectedYear }}</small><strong>{{ selectedLabel }}</strong></div>
        </header>
        <div class="date-picker-calendar">
          <header><button type="button" aria-label="Previous month" @click="moveMonth(-1)"><MdiIcon icon="mdi:chevron-left" :size="27" /></button><strong>{{ monthLabel }}</strong><button type="button" aria-label="Next month" @click="moveMonth(1)"><MdiIcon icon="mdi:chevron-right" :size="27" /></button></header>
          <div class="date-picker-weekdays"><span v-for="(weekday, index) in weekdays" :key="index">{{ weekday }}</span></div>
          <div class="date-picker-days"><span v-for="(day, index) in calendarDays" :key="index"><button v-if="day" type="button" :class="{ selected: isSelected(day) }" @click="choose(day)">{{ day }}</button></span></div>
        </div>
        <footer><button type="button" @click="cancelDate">{{ t('action.cancel') }}</button><button type="button" class="confirm" :disabled="!draft" @click="confirmDate">OK</button></footer>
      </section>
    </div>
  </Teleport>
</template>
