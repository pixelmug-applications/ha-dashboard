<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";
import { parseLocalDate } from "./datePresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, busy: Boolean, canSet: Boolean });
const emit = defineEmits(["call"]);
const { locale, t } = useI18n();
const value = ref("");
const open = ref(false);
const draft = ref("");
const visibleYear = ref(new Date().getFullYear());
const visibleMonth = ref(new Date().getMonth());

watch(() => props.entity.capabilities?.value?.value ?? props.entity.state, (next) => { value.value = String(next || ""); }, { immediate: true });

function openPicker() {
  if (props.busy || !props.canSet || !props.entity.available) return;
  const selected = parseLocalDate(value.value) || new Date();
  draft.value = value.value || toDateValue(selected);
  visibleYear.value = selected.getFullYear();
  visibleMonth.value = selected.getMonth();
  open.value = true;
}
function toDateValue(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function moveMonth(offset) {
  const next = new Date(visibleYear.value, visibleMonth.value + offset, 1);
  visibleYear.value = next.getFullYear();
  visibleMonth.value = next.getMonth();
}
function choose(day) { draft.value = toDateValue(new Date(visibleYear.value, visibleMonth.value, day)); }
function cancel() { open.value = false; }
function confirm() {
  if (!props.canSet || !draft.value) return;
  value.value = draft.value;
  open.value = false;
  emit("call", "setValue", { date: value.value });
}

const disabled = computed(() => props.busy || !props.canSet || !props.entity.available);
const fieldLabel = computed(() => {
  const selected = parseLocalDate(value.value);
  return selected ? new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "numeric", day: "numeric" }).format(selected) : value.value;
});
const selectedDate = computed(() => parseLocalDate(draft.value));
const selectedYear = computed(() => selectedDate.value?.getFullYear() || visibleYear.value);
const selectedLabel = computed(() => selectedDate.value
  ? new Intl.DateTimeFormat(locale.value, { month: "short", day: "numeric", year: "numeric" }).format(selectedDate.value)
  : "");
const monthLabel = computed(() => new Intl.DateTimeFormat(locale.value, { month: "long", year: "numeric" }).format(new Date(visibleYear.value, visibleMonth.value, 1)));
const weekdays = computed(() => Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale.value, { weekday: "narrow" }).format(new Date(2021, 7, index + 1))));
const calendarDays = computed(() => {
  const leading = new Date(visibleYear.value, visibleMonth.value, 1).getDay();
  const count = new Date(visibleYear.value, visibleMonth.value + 1, 0).getDate();
  return [...Array.from({ length: leading }, () => null), ...Array.from({ length: count }, (_, index) => index + 1)];
});
function isSelected(day) {
  const selected = selectedDate.value;
  return Boolean(day && selected && selected.getFullYear() === visibleYear.value && selected.getMonth() === visibleMonth.value && selected.getDate() === day);
}
</script>

<template>
  <section class="date-detail-control">
    <button class="date-value-field" type="button" :disabled="disabled" :aria-label="t('field.value')" @click="openPicker">
      <span>{{ fieldLabel }}</span>
      <MdiIcon icon="mdi:calendar-blank" :size="26" />
    </button>
  </section>
  <Teleport to="body">
    <div v-if="open" class="date-picker-backdrop" @click.self="cancel">
      <section class="date-picker-dialog" role="dialog" aria-modal="true" :aria-label="t('domain.date')">
        <header class="date-picker-selection">
          <button type="button" :aria-label="t('action.cancel')" @click="cancel"><MdiIcon icon="mdi:close" :size="28" /></button>
          <div><small>{{ selectedYear }}</small><strong>{{ selectedLabel }}</strong></div>
        </header>
        <div class="date-picker-calendar">
          <header>
            <button type="button" aria-label="Previous month" @click="moveMonth(-1)"><MdiIcon icon="mdi:chevron-left" :size="27" /></button>
            <strong>{{ monthLabel }}</strong>
            <button type="button" aria-label="Next month" @click="moveMonth(1)"><MdiIcon icon="mdi:chevron-right" :size="27" /></button>
          </header>
          <div class="date-picker-weekdays"><span v-for="(weekday, index) in weekdays" :key="index">{{ weekday }}</span></div>
          <div class="date-picker-days">
            <span v-for="(day, index) in calendarDays" :key="index">
              <button v-if="day" type="button" :class="{ selected: isSelected(day) }" @click="choose(day)">{{ day }}</button>
            </span>
          </div>
        </div>
        <footer>
          <button type="button" @click="cancel">{{ t('action.cancel') }}</button>
          <button type="button" class="confirm" :disabled="!draft" @click="confirm">OK</button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>
