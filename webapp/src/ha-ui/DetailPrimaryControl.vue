<script setup>
import { reactive, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCapability, entityFeatures, entityPowerAction } from "../../model.js";
import LightDetailControl from "./LightDetailControl.vue";
import LightPowerControl from "./LightPowerControl.vue";
import SwitchPowerControl from "./SwitchPowerControl.vue";
import InputBooleanDetailControl from "./InputBooleanDetailControl.vue";
import CoverDetailControl from "./CoverDetailControl.vue";
import LockDetailControl from "./LockDetailControl.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t } = useI18n();
const values = reactive({});
const detailFeatures = () => entityFeatures(props.snapshot, props.entity, "detail");
const feature = (type) => detailFeatures().some((item) => item.type === type);
const capability = (name) => entityCapability(props.entity, name) || {};
const lightControl = () => ["brightness", "color", "colorTemperature"].some(feature);
const component = () => props.entity.presentation?.component || props.snapshot.contracts?.[props.entity.domain]?.presentation?.component || props.entity.domain;
const lightPowerOnly = () => component() === "light" && feature("power") && !lightControl() && Boolean(entityPowerAction(props.snapshot, props.entity));
const switchPowerControl = () => component() === "switch" && feature("power") && Boolean(entityPowerAction(props.snapshot, props.entity));
const inputBooleanControl = () => component() === "input_boolean" && feature("power") && Boolean(entityPowerAction(props.snapshot, props.entity));
const coverControl = () => component() === "cover";
const lockControl = () => component() === "lock";
watch(() => [props.entity.entityId, props.entity.state, props.entity.capabilities], sync, { immediate: true, deep: true });

function sync() {
  Object.assign(values, {
    temperature: capability("targetTemperature").value ?? 22,
    position: capability("position").value ?? 50,
    percentage: capability("percentage").value ?? 50,
    volume: capability("volume").value ?? .5,
    humidity: capability("humidity").value ?? 50,
    hvacMode: capability("hvacMode").value,
    mode: capability("mode").value,
    operationMode: capability("operationMode").value,
    number: Number(capability("value").value) || 0,
    option: capability("selection").value,
    oscillating: Boolean(capability("oscillation").value),
    code: "",
  });
}
function has(method) { return Boolean(availableAction(props.snapshot, props.entity, method)); }
function call(method, params) { emit("call", method, params); }
function alarmParams() { return values.code ? { code: values.code } : {}; }
</script>

<template>
  <section class="primary-controls">
    <LightDetailControl v-if="lightControl()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
    <LightPowerControl v-else-if="lightPowerOnly()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
    <SwitchPowerControl v-else-if="switchPowerControl()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
    <InputBooleanDetailControl v-else-if="inputBooleanControl()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
    <CoverDetailControl v-else-if="coverControl()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
    <LockDetailControl v-else-if="lockControl()" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />

    <div v-if="feature('targetTemperature') && has('setTemperature')" class="primary-control"><label>{{ t('field.targetTemperature') }}<output>{{ values.temperature }}°</output></label><input v-model.number="values.temperature" type="range" :min="capability('targetTemperature').min ?? 7" :max="capability('targetTemperature').max ?? 100" :step="capability('targetTemperature').step || 0.5" :disabled="busy" @change="call('setTemperature', { temperature: values.temperature })" /></div>
    <label v-if="feature('hvacMode') && has('setHvacMode')" class="primary-select">{{ t('field.hvac_mode') }}<select v-model="values.hvacMode" :disabled="busy" @change="call('setHvacMode', { mode: values.hvacMode })"><option v-for="mode in capability('hvacMode').options || []" :key="mode" :value="mode">{{ mode }}</option></select></label>
    <label v-if="feature('operationMode') && has('setOperationMode')" class="primary-select">{{ t('field.mode') }}<select v-model="values.operationMode" :disabled="busy" @change="call('setOperationMode', { mode: values.operationMode })"><option v-for="mode in capability('operationMode').options || []" :key="mode" :value="mode">{{ mode }}</option></select></label>

    <div v-if="!coverControl() && feature('position') && has('setPosition')" class="primary-control"><label>{{ t('field.position') }}<output>{{ values.position }}%</output></label><input v-model.number="values.position" type="range" :min="capability('position').min ?? 0" :max="capability('position').max ?? 100" :disabled="busy" @change="call('setPosition', { position: values.position })" /></div>
    <div v-if="feature('percentage') && has('setPercentage')" class="primary-control"><label>{{ t('field.speed') }}<output>{{ values.percentage }}%</output></label><input v-model.number="values.percentage" type="range" :min="capability('percentage').min ?? 0" :max="capability('percentage').max ?? 100" :step="capability('percentage').step || 1" :disabled="busy" @change="call('setPercentage', { percentage: values.percentage })" /></div>
    <label v-if="feature('oscillation') && has('oscillate')" class="primary-toggle"><span>{{ t('field.oscillating') }}</span><input v-model="values.oscillating" type="checkbox" :disabled="busy" @change="call('oscillate', { oscillating: values.oscillating })" /></label>
    <div v-if="feature('volume') && has('setVolume')" class="primary-control"><label>{{ t('field.volume') }}<output>{{ Math.round(values.volume * 100) }}%</output></label><input v-model.number="values.volume" type="range" :min="capability('volume').min ?? 0" :max="capability('volume').max ?? 1" step=".01" :disabled="busy" @change="call('setVolume', { level: values.volume })" /></div>

    <template v-if="feature('humidity') || feature('mode')">
      <div v-if="has('setHumidity')" class="primary-control"><label>{{ t('field.targetHumidity') }}<output>{{ values.humidity }}%</output></label><input v-model.number="values.humidity" type="range" :min="capability('humidity').min ?? 0" :max="capability('humidity').max ?? 100" :step="capability('humidity').step || 1" :disabled="busy" @change="call('setHumidity', { humidity: values.humidity })" /></div>
      <label v-if="has('setMode')" class="primary-select">{{ t('field.mode') }}<select v-model="values.mode" :disabled="busy" @change="call('setMode', { mode: values.mode })"><option v-for="mode in capability('mode').options || []" :key="mode" :value="mode">{{ mode }}</option></select></label>
    </template>

    <div v-if="feature('value') && capability('value').type === 'number' && has('setValue')" class="primary-control"><label>{{ t('field.value') }}<output>{{ values.number }}{{ capability('value').unit || '' }}</output></label><input v-model.number="values.number" type="range" :min="capability('value').min ?? 0" :max="capability('value').max ?? 100" :step="capability('value').step || 1" :disabled="busy" @change="call('setValue', { value: values.number })" /></div>
    <label v-if="feature('selection') && has('selectOption')" class="primary-select">{{ t('field.option') }}<select v-model="values.option" :disabled="busy" @change="call('selectOption', { option: values.option })"><option v-for="option in capability('selection').options || []" :key="option" :value="option">{{ option }}</option></select></label>

    <div v-if="feature('alarm')" class="alarm-controls">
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
