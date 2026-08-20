<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { parseTimeValue } from "./timePresentation.js";

const props = defineProps({ entity: { type: Object, required: true }, busy: Boolean, canSet: Boolean });
const emit = defineEmits(["call"]);
const { locale } = useI18n();
const current = ref({ hour: 0, minute: 0, second: 0 });
watch(() => props.entity.capabilities?.value?.value ?? props.entity.state, (value) => { const parsed = parseTimeValue(value); if (parsed) current.value = parsed; }, { immediate: true });

const disabled = computed(() => props.busy || !props.canSet || !props.entity.available);
const uses12Hour = computed(() => Boolean(new Intl.DateTimeFormat(locale.value, { hour: "numeric" }).resolvedOptions().hour12));
const hour = computed(() => uses12Hour.value ? (current.value.hour % 12 || 12) : current.value.hour);
const minute = computed(() => String(current.value.minute).padStart(2, "0"));
const period = computed(() => current.value.hour >= 12 ? "PM" : "AM");

function changeTime(event) {
  if (disabled.value) return;
  const form = event.currentTarget.form;
  let nextHour = Math.max(uses12Hour.value ? 1 : 0, Math.min(uses12Hour.value ? 12 : 23, Number(form.elements.hour.value)));
  const nextMinute = Math.max(0, Math.min(59, Number(form.elements.minute.value)));
  if (uses12Hour.value) nextHour = (nextHour % 12) + (form.elements.period.value === "PM" ? 12 : 0);
  current.value = { hour: nextHour, minute: nextMinute, second: 0 };
  emit("call", "setValue", { time: `${String(nextHour).padStart(2, "0")}:${String(nextMinute).padStart(2, "0")}:00` });
}
</script>

<template>
  <section class="time-detail-control">
    <form class="time-value-field" @submit.prevent>
      <label><small>hh</small><input name="hour" type="number" :value="hour" :min="uses12Hour ? 1 : 0" :max="uses12Hour ? 12 : 23" :disabled="disabled" @change="changeTime" /></label>
      <b>:</b>
      <label><small>mm</small><input name="minute" type="number" :value="minute" min="0" max="59" :disabled="disabled" @change="changeTime" /></label>
      <select v-if="uses12Hour" name="period" :value="period" :disabled="disabled" @change="changeTime"><option>AM</option><option>PM</option></select>
      <input v-else name="period" type="hidden" value="AM" />
    </form>
  </section>
</template>
