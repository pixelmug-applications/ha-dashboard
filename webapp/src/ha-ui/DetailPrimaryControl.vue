<script setup>
import { reactive, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction } from "../../model.js";
import { hexToRgb, rgbToHex } from "../presentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const values = reactive({});
watch(() => [props.entity.entityId, props.entity.state, props.entity.attributes], sync, { immediate: true, deep: true });

function sync() {
  const a = props.entity.attributes || {};
  Object.assign(values, { brightness: Math.max(1, Math.round((Number(a.brightness) || 128) / 255 * 100)), color: rgbToHex(a.rgb_color || [255, 180, 100]), kelvin: a.color_temp_kelvin || 4000, temperature: a.temperature ?? 22, position: a.current_position ?? 50, percentage: a.percentage ?? 50, volume: a.volume_level ?? .5, humidity: a.humidity ?? 50, hvacMode: props.entity.state, mode: a.mode, operationMode: a.operation_mode, number: Number(props.entity.state) || 0, option: props.entity.state, oscillating: Boolean(a.oscillating), code: "" });
}
function has(method) { return Boolean(availableAction(props.snapshot, props.entity, method)); }
function call(method, params) { emit("call", method, params); }
function alarmParams() { return values.code ? { code: values.code } : {}; }
</script>

<template>
  <section class="primary-controls">
    <div v-if="entity.domain === 'light' && has('setBrightness')" class="primary-control"><label>{{ t('field.brightness') }}<output>{{ values.brightness }}%</output></label><input v-model.number="values.brightness" type="range" min="1" max="100" :disabled="busy" @change="call('setBrightness', { percent: values.brightness })" /></div>
    <div v-if="entity.domain === 'light' && has('setColor')" class="primary-control color-row"><span>{{ t('field.color') }}</span><input v-model="values.color" type="color" :disabled="busy" @change="call('setColor', { rgb_color: hexToRgb(values.color) })" /></div>
    <div v-if="entity.domain === 'light' && has('setColorTemperature')" class="primary-control"><label>{{ t('action.setColorTemperature') }}<output>{{ values.kelvin }} K</output></label><input v-model.number="values.kelvin" type="range" :min="entity.attributes?.min_color_temp_kelvin || 2000" :max="entity.attributes?.max_color_temp_kelvin || 6500" step="50" :disabled="busy" @change="call('setColorTemperature', { kelvin: values.kelvin })" /></div>

    <div v-if="['climate', 'water_heater'].includes(entity.domain) && has('setTemperature')" class="primary-control"><label>{{ t('field.targetTemperature') }}<output>{{ values.temperature }}°</output></label><input v-model.number="values.temperature" type="range" :min="entity.attributes?.min_temp || 7" :max="entity.attributes?.max_temp || (entity.domain === 'climate' ? 35 : 100)" :step="entity.attributes?.target_temp_step || 0.5" :disabled="busy" @change="call('setTemperature', { temperature: values.temperature })" /></div>
    <label v-if="entity.domain === 'climate' && has('setHvacMode')" class="primary-select">{{ t('field.hvac_mode') }}<select v-model="values.hvacMode" :disabled="busy" @change="call('setHvacMode', { mode: values.hvacMode })"><option v-for="mode in entity.attributes?.hvac_modes || []" :key="mode" :value="mode">{{ mode }}</option></select></label>
    <label v-if="entity.domain === 'water_heater' && has('setOperationMode')" class="primary-select">{{ t('field.mode') }}<select v-model="values.operationMode" :disabled="busy" @change="call('setOperationMode', { mode: values.operationMode })"><option v-for="mode in entity.attributes?.operation_list || []" :key="mode" :value="mode">{{ mode }}</option></select></label>

    <div v-if="['cover', 'valve'].includes(entity.domain) && has('setPosition')" class="primary-control"><label>{{ t('field.position') }}<output>{{ values.position }}%</output></label><input v-model.number="values.position" type="range" min="0" max="100" :disabled="busy" @change="call('setPosition', { position: values.position })" /></div>
    <div v-if="entity.domain === 'fan' && has('setPercentage')" class="primary-control"><label>{{ t('field.speed') }}<output>{{ values.percentage }}%</output></label><input v-model.number="values.percentage" type="range" min="0" max="100" :step="entity.attributes?.percentage_step || 1" :disabled="busy" @change="call('setPercentage', { percentage: values.percentage })" /></div>
    <label v-if="entity.domain === 'fan' && has('oscillate')" class="primary-toggle"><span>{{ t('field.oscillating') }}</span><input v-model="values.oscillating" type="checkbox" :disabled="busy" @change="call('oscillate', { oscillating: values.oscillating })" /></label>
    <div v-if="entity.domain === 'media_player' && has('setVolume')" class="primary-control"><label>{{ t('field.volume') }}<output>{{ Math.round(values.volume * 100) }}%</output></label><input v-model.number="values.volume" type="range" min="0" max="1" step=".01" :disabled="busy" @change="call('setVolume', { level: values.volume })" /></div>

    <template v-if="entity.domain === 'humidifier'">
      <div v-if="has('setHumidity')" class="primary-control"><label>{{ t('field.targetHumidity') }}<output>{{ values.humidity }}%</output></label><input v-model.number="values.humidity" type="range" :min="entity.attributes?.min_humidity || 0" :max="entity.attributes?.max_humidity || 100" :disabled="busy" @change="call('setHumidity', { humidity: values.humidity })" /></div>
      <label v-if="has('setMode')" class="primary-select">{{ t('field.mode') }}<select v-model="values.mode" :disabled="busy" @change="call('setMode', { mode: values.mode })"><option v-for="mode in entity.attributes?.available_modes || []" :key="mode" :value="mode">{{ mode }}</option></select></label>
    </template>

    <div v-if="['number', 'input_number'].includes(entity.domain) && has('setValue')" class="primary-control"><label>{{ t('field.value') }}<output>{{ values.number }}{{ entity.attributes?.unit_of_measurement || '' }}</output></label><input v-model.number="values.number" type="range" :min="entity.attributes?.min ?? 0" :max="entity.attributes?.max ?? 100" :step="entity.attributes?.step || 1" :disabled="busy" @change="call('setValue', { value: values.number })" /></div>
    <label v-if="['select', 'input_select'].includes(entity.domain) && has('selectOption')" class="primary-select">{{ t('field.option') }}<select v-model="values.option" :disabled="busy" @change="call('selectOption', { option: values.option })"><option v-for="option in entity.attributes?.options || []" :key="option" :value="option">{{ option }}</option></select></label>

    <div v-if="entity.domain === 'alarm_control_panel'" class="alarm-controls">
      <label class="primary-select">{{ t('field.code') }}<input v-model="values.code" type="password" inputmode="numeric" autocomplete="one-time-code" :disabled="busy" /></label>
      <div class="alarm-actions">
        <button v-if="has('disarm')" type="button" :disabled="busy" @click="call('disarm', alarmParams())">{{ t('action.disarm') }}</button>
        <button v-if="has('armHome')" type="button" :disabled="busy" @click="call('armHome', alarmParams())">{{ t('action.armHome') }}</button>
        <button v-if="has('armAway')" type="button" :disabled="busy" @click="call('armAway', alarmParams())">{{ t('action.armAway') }}</button>
        <button v-if="has('armNight')" type="button" :disabled="busy" @click="call('armNight', alarmParams())">{{ t('action.armNight') }}</button>
      </div>
    </div>
  </section>
</template>
