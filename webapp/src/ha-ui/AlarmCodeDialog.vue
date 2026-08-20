<script setup>
import { nextTick, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
const props = defineProps({ open: Boolean, format: String, busy: Boolean });
const emit = defineEmits(["cancel", "confirm"]);
const { t } = useI18n();
const value = ref("");
const input = ref();
watch(() => props.open, async (open) => { if (open) { value.value = ""; await nextTick(); input.value?.focus(); } });
function confirm() { if (value.value) emit("confirm", value.value); }
function backdrop(event) { if (event.target === event.currentTarget) emit("cancel"); }
</script>
<template>
  <div v-if="open" class="alarm-code-backdrop" role="presentation" @click.stop="backdrop">
    <form class="alarm-code-dialog" role="dialog" aria-modal="true" :aria-label="t('alarm.enterCode')" @submit.prevent="confirm">
      <h3>{{ t('alarm.enterCode') }}</h3>
      <input ref="input" v-model="value" :type="format === 'text' ? 'text' : 'password'" :inputmode="format === 'number' ? 'numeric' : 'text'" autocomplete="one-time-code" :placeholder="t('field.code')" :disabled="busy" />
      <div><button type="button" @click="$emit('cancel')">{{ t('action.cancel') }}</button><button class="primary" type="submit" :disabled="busy || !value">{{ t('alarm.confirm') }}</button></div>
    </form>
  </div>
</template>
