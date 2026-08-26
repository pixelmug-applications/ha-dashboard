<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCatalog, stateDisplay } from "../../model.js";
import { formatValue, relativeTime } from "../presentation.js";
import EntityIcon from "../ha-ui/EntityIcon.vue";
import HistoryPanel from "../ha-ui/HistoryPanel.vue";
import ButtonHistoryPanel from "../ha-ui/ButtonHistoryPanel.vue";
import EventHistoryPanel from "../ha-ui/EventHistoryPanel.vue";
import NumberHistoryPanel from "../ha-ui/NumberHistoryPanel.vue";
import DateDetailControl from "../ha-ui/DateDetailControl.vue";
import DateTimeDetailControl from "../ha-ui/DateTimeDetailControl.vue";
import TextHistoryPanel from "../ha-ui/TextHistoryPanel.vue";
import SelectDetailControl from "../ha-ui/SelectDetailControl.vue";
import SelectHistoryPanel from "../ha-ui/SelectHistoryPanel.vue";
import TimeDetailControl from "../ha-ui/TimeDetailControl.vue";
import TimerValue from "../ha-ui/TimerValue.vue";
import TimerDetailControl from "../ha-ui/TimerDetailControl.vue";
import CounterDetailControl from "../ha-ui/CounterDetailControl.vue";
import TodoDetailControl from "../ha-ui/TodoDetailControl.vue";
import DetailPrimaryControl from "../ha-ui/DetailPrimaryControl.vue";
import LawnMowerDetailControl from "../ha-ui/LawnMowerDetailControl.vue";
import ValveDetailControl from "../ha-ui/ValveDetailControl.vue";
import VacuumDetailControl from "../ha-ui/VacuumDetailControl.vue";
import FanDetailControl from "../ha-ui/FanDetailControl.vue";
import WaterHeaterDetailControl from "../ha-ui/WaterHeaterDetailControl.vue";
import HumidifierDetailControl from "../ha-ui/HumidifierDetailControl.vue";
import ClimateDetailControl from "../ha-ui/ClimateDetailControl.vue";
import WeatherDetailControl from "../ha-ui/WeatherDetailControl.vue";
import MediaPlayerDetailControl from "../ha-ui/MediaPlayerDetailControl.vue";
import RemoteDetailControl from "../ha-ui/RemoteDetailControl.vue";
import SirenDetailControl from "../ha-ui/SirenDetailControl.vue";
import AlarmControlPanelDetailControl from "../ha-ui/AlarmControlPanelDetailControl.vue";
import AutomationToggleControl from "../ha-ui/AutomationToggleControl.vue";
import AutomationDetailControl from "../ha-ui/AutomationDetailControl.vue";
import SceneDetailControl from "../ha-ui/SceneDetailControl.vue";
import ScriptDetailControl from "../ha-ui/ScriptDetailControl.vue";
import CameraDetailControl from "../ha-ui/CameraDetailControl.vue";
import GroupMemberList from "../ha-ui/GroupMemberList.vue";
import PixelMugSettingsPanel from "../ha-ui/PixelMugSettingsPanel.vue";
import BinarySensorHistoryPanel from "../ha-ui/BinarySensorHistoryPanel.vue";
import DeviceTrackerHistoryPanel from "../ha-ui/DeviceTrackerHistoryPanel.vue";
import SensorHistoryPanel from "../ha-ui/SensorHistoryPanel.vue";
import { binarySensorState } from "../ha-ui/binarySensorPresentation.js";
import { deviceTrackerState } from "../ha-ui/deviceTrackerPresentation.js";
import { formatSensorValue } from "../ha-ui/sensorPresentation.js";
import { alarmStateLabel } from "../ha-ui/alarmPresentation.js";
import { detailControlMethods } from "../ha-ui/detailControlMethods.js";
import { entitySecondaryInfo } from "../ha-ui/entityAppearance.js";
import { eventOccurredAt, eventType } from "../ha-ui/eventPresentation.js";
import { formatNumberValue } from "../ha-ui/numberPresentation.js";
import { formatDateValue } from "../ha-ui/datePresentation.js";
import { formatDateTimeValue } from "../ha-ui/dateTimePresentation.js";
import { formatImageUpdatedAt } from "../ha-ui/imagePresentation.js";
import { formatTimeValue } from "../ha-ui/timePresentation.js";
import ActionForm from "./ActionForm.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean, message: { type: Object, default: () => ({}) }, loadHistory: { type: Function, required: true }, loadForecast: { type: Function, required: true }, loadImage: { type: Function, required: true }, loadCameraSnapshot: { type: Function, required: true }, loadTodoItems: { type: Function, required: true }, callEntityAction: { type: Function, required: true }, pixelMugSetting: { type: Object, default: undefined }, loadPixelMugSetting: { type: Function, required: true }, syncPixelMugSetting: { type: Function, required: true } });
const emit = defineEmits(["close", "call"]);
const { t, te, locale } = useI18n();
const contract = computed(() => entityCatalog(props.snapshot, props.entity));
const allActions = computed(() => Object.entries(contract.value.actions || {}).filter(([method]) => availableAction(props.snapshot, props.entity, method)));
const handledMethods = computed(() => detailControlMethods(props.snapshot, props.entity));
const actions = computed(() => allActions.value.filter(([method]) => !handledMethods.value.has(method)));
const attributes = computed(() => [["state", props.entity.state], ...Object.entries(props.entity.attributes || {}).filter(([key]) => !["friendly_name", "icon"].includes(key))]);
const tab = ref("control");
const component = computed(() => props.entity.presentation?.component || contract.value.presentation?.component || props.entity.domain);
const hasPixelMug = computed(() => ["lock", "switch", "sensor"].includes(component.value));
const hasControls = computed(() => allActions.value.length > 0 || component.value === "weather");
watch(() => [component.value, hasControls.value], ([kind, controls]) => {
  if (kind === "sensor" && !controls && tab.value === "control") tab.value = "history";
}, { immediate: true });
const canPress = computed(() => component.value === "button" && availableAction(props.snapshot, props.entity, "press"));
const canActivateScene = computed(() => component.value === "scene" && availableAction(props.snapshot, props.entity, "activate"));
const sceneLastActivated = computed(() => relativeTime(props.entity.capabilities?.action?.lastTriggered || props.entity.state || props.entity.lastUpdated, t));
const eventOccurredDate = computed(() => {
  const date = new Date(eventOccurredAt(props.entity));
  return Number.isNaN(date.getTime()) ? t("state.unknown") : new Intl.DateTimeFormat(locale.value, { year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }).format(date);
});
const latestEventType = computed(() => eventType(props.entity));
const numberCapability = computed(() => props.entity.capabilities?.value || {});
const numberValue = ref(0);
watch(() => numberCapability.value.value, (value) => { numberValue.value = Number(value) || 0; }, { immediate: true });
const canSetValue = computed(() => component.value === "number" && availableAction(props.snapshot, props.entity, "setValue"));
const currentNumberValue = computed(() => formatNumberValue(props.entity, locale.value, numberValue.value));
const canSetDate = computed(() => component.value === "date" && availableAction(props.snapshot, props.entity, "setValue"));
const currentDate = computed(() => formatDateValue(numberCapability.value.value ?? props.entity.state, locale.value));
const canSetDateTime = computed(() => component.value === "datetime" && availableAction(props.snapshot, props.entity, "setValue"));
const currentDateTime = computed(() => formatDateTimeValue(numberCapability.value.value ?? props.entity.state, locale.value));
const canSetText = computed(() => component.value === "text" && availableAction(props.snapshot, props.entity, "setValue"));
const textValue = ref("");
watch(() => component.value === "text" ? (numberCapability.value.value ?? props.entity.state) : undefined, (value) => { if (value != null) textValue.value = String(value); }, { immediate: true });
const textFieldLabel = computed(() => {
  const device = props.snapshot.registries?.devices?.find((item) => item.id === props.entity.deviceId);
  return [device?.name, props.entity.name || props.entity.entityId].filter(Boolean).join(" ");
});
const imageData = ref();
const imageLoading = ref(false);
const imageError = ref("");
let imageLoadSequence = 0;
watch(() => component.value === "image" ? [props.entity.entityId, props.entity.capabilities?.image?.updatedAt, props.entity.state] : undefined, async (key) => {
  if (!key) return;
  const sequence = ++imageLoadSequence; imageLoading.value = true; imageError.value = "";
  try { const result = await props.loadImage(props.entity); if (sequence === imageLoadSequence) imageData.value = result; }
  catch (cause) { if (sequence === imageLoadSequence) imageError.value = cause.message || t("image.failed"); }
  finally { if (sequence === imageLoadSequence) imageLoading.value = false; }
}, { immediate: true });
const imageSrc = computed(() => imageData.value?.data ? `data:${imageData.value.contentType || "image/jpeg"};base64,${imageData.value.data}` : "");
const imageUpdatedDate = computed(() => formatImageUpdatedAt(props.entity, locale.value));
const canSetTime = computed(() => component.value === "time" && availableAction(props.snapshot, props.entity, "setValue"));
const currentTime = computed(() => formatTimeValue(numberCapability.value.value ?? props.entity.state, locale.value));
const todoCount = computed(() => props.entity.capabilities?.items?.incomplete ?? props.entity.state);
const binarySensorCurrentState = computed(() => binarySensorState(props.entity, t));
const sensorCurrentValue = computed(() => formatSensorValue(props.entity, locale.value, t));
const geoLocationCurrentValue = computed(() => formatSensorValue(props.entity, locale.value, t));
const deviceTrackerCurrentState = computed(() => deviceTrackerState(props.entity, t));
const zoneCurrentValue = computed(() => String(props.entity.capabilities?.zone?.persons ?? props.entity.state ?? 0));
const alarmCurrentState = computed(() => alarmStateLabel(props.entity, t));
const heroState = computed(() => component.value === "alarm_control_panel" ? alarmCurrentState.value : ["cover", "valve", "fan", "water_heater", "humidifier", "climate"].includes(component.value) ? entitySecondaryInfo(props.entity, t, stateDisplay, component.value) : stateDisplay(props.entity, t));
const counterValue = computed(() => props.entity.available === false ? stateDisplay(props.entity, t) : String(props.entity.state ?? ""));
let scrollLock;

onMounted(() => {
  const body = document.body;
  const root = document.documentElement;
  const scrollTop = globalThis.scrollY || root.scrollTop || 0;
  scrollLock = {
    scrollTop,
    body: { position: body.style.position, top: body.style.top, left: body.style.left, right: body.style.right, width: body.style.width, overflow: body.style.overflow },
    rootOverflow: root.style.overflow,
  };
  root.style.overflow = "hidden";
  Object.assign(body.style, { position: "fixed", top: `-${scrollTop}px`, left: "0", right: "0", width: "100%", overflow: "hidden" });
});

onBeforeUnmount(() => {
  if (!scrollLock) return;
  const body = document.body;
  const root = document.documentElement;
  Object.assign(body.style, scrollLock.body);
  root.style.overflow = scrollLock.rootOverflow;
  globalThis.scrollTo?.(0, scrollLock.scrollTop);
});

watch(() => props.entity.entityId, () => { tab.value = hasControls.value ? "control" : "history"; }, { immediate: true });

function label(method) { return te(`action.${method}`) ? t(`action.${method}`) : method; }
function fieldLabel(name) { return te(`field.${name}`) ? t(`field.${name}`) : name.replaceAll("_", " "); }
function simplePrimary(method) { return [props.entity.state === "on" ? "turnOff" : "turnOn", "play", "start", "activate", "run", "press"].includes(method); }
function call(method, params = {}) { emit("call", props.entity, method, params); }
function setNumberValue() { if (canSetValue.value) call("setValue", { value: numberValue.value }); }
function setTextValue() { if (canSetText.value) call("setValue", { value: textValue.value }); }
</script>

<template>
  <Teleport to="body">
    <div class="detail-dialog" role="presentation" @click.self="$emit('close')">
      <article class="detail-sheet" :class="{ 'sensor-detail-sheet': component === 'sensor', 'geo-location-detail-sheet': component === 'geo_location', 'device-tracker-detail-sheet': component === 'device_tracker', 'zone-detail-sheet': component === 'zone', 'scene-detail-sheet': component === 'scene', 'script-detail-sheet': component === 'script', 'number-detail-sheet': component === 'number', 'datetime-detail-sheet': component === 'datetime', 'text-detail-sheet': component === 'text', 'select-detail-sheet': component === 'select', 'image-detail-sheet': component === 'image', 'camera-detail-sheet': component === 'camera', 'calendar-detail-sheet': component === 'calendar', 'time-detail-sheet': component === 'time', 'timer-detail-sheet': component === 'timer', 'schedule-detail-sheet': component === 'schedule', 'counter-detail-sheet': component === 'counter', 'todo-detail-sheet': component === 'todo', 'binary-sensor-detail-sheet': component === 'binary_sensor', 'media-player-detail-sheet': component === 'media_player' }" role="dialog" aria-modal="true" :aria-label="entity.name || entity.entityId">
        <header class="detail-header" :class="{ 'sensor-detail-header': component === 'sensor', 'geo-location-detail-header': component === 'geo_location', 'device-tracker-detail-header': component === 'device_tracker', 'zone-detail-header': component === 'zone', 'button-detail-header': component === 'button', 'event-detail-header': component === 'event', 'scene-detail-header': component === 'scene', 'script-detail-header': component === 'script', 'number-detail-header': component === 'number', 'date-detail-header': component === 'date', 'datetime-detail-header': component === 'datetime', 'text-detail-header': component === 'text', 'select-detail-header': component === 'select', 'image-detail-header': component === 'image', 'calendar-detail-header': component === 'calendar', 'time-detail-header': component === 'time', 'timer-detail-header': component === 'timer', 'schedule-detail-header': component === 'schedule', 'counter-detail-header': component === 'counter', 'todo-detail-header': component === 'todo', 'binary-sensor-detail-header': component === 'binary_sensor', 'remote-detail-header': component === 'remote', 'automation-detail-header': component === 'automation' }">
          <span v-if="component === 'image'" class="image-detail-thumbnail"><img v-if="imageSrc" :src="imageSrc" alt="" /><EntityIcon v-else :entity="entity" :snapshot="snapshot" :size="27" /></span>
          <EntityIcon v-else :entity="entity" :snapshot="snapshot" :size="27" :framed="!['binary_sensor', 'sensor', 'geo_location', 'device_tracker', 'zone', 'automation', 'timer', 'schedule', 'counter', 'calendar'].includes(component)" />
          <div><h2>{{ entity.name || entity.entityId }}</h2><p>{{ component === 'scene' ? sceneLastActivated : entity.entityId }}</p></div>
          <SelectDetailControl v-if="component === 'select'" :entity="entity" :busy="busy" :can-set="availableAction(snapshot, entity, 'selectOption')" @call="(method, params) => call(method, params)" />
          <label v-if="component === 'text'" class="text-detail-editor"><span>{{ textFieldLabel }}</span><input v-model="textValue" :type="numberCapability.mode === 'password' ? 'password' : 'text'" :minlength="numberCapability.min" :maxlength="numberCapability.max" :disabled="busy || !canSetText || !entity.available" @change="setTextValue" @keydown.enter.prevent="$event.currentTarget.blur()" /></label>
          <div v-if="component === 'event'" class="event-detail-latest"><strong>{{ eventOccurredDate }}</strong><span>{{ latestEventType }}</span></div>
          <div v-if="component === 'number'" class="number-detail-control"><input v-model.number="numberValue" type="range" :min="numberCapability.min ?? 0" :max="numberCapability.max ?? 100" :step="numberCapability.step || 1" :disabled="busy || !canSetValue || !entity.available" @change="setNumberValue" /><output>{{ currentNumberValue }}</output></div>
          <strong v-if="component === 'date'" class="date-detail-current">{{ currentDate }}</strong>
          <strong v-if="component === 'datetime'" class="datetime-detail-current">{{ currentDateTime }}</strong>
          <strong v-if="component === 'image'" class="image-detail-current">{{ imageUpdatedDate }}</strong>
          <strong v-if="component === 'time'" class="time-detail-current">{{ currentTime }}</strong>
          <strong v-if="component === 'timer'" class="timer-detail-current"><TimerValue :entity="entity" /></strong>
          <strong v-if="component === 'schedule'" class="schedule-detail-current">{{ stateDisplay(entity, t) }}</strong>
          <strong v-if="component === 'calendar'" class="calendar-detail-current">{{ stateDisplay(entity, t) }}</strong>
          <strong v-if="component === 'counter'" class="counter-detail-current">{{ counterValue }}</strong>
          <strong v-if="component === 'todo'" class="todo-detail-count">{{ todoCount }}</strong>
          <strong v-if="component === 'binary_sensor'" class="binary-sensor-detail-current">{{ binarySensorCurrentState }}</strong>
          <strong v-if="component === 'sensor'" class="sensor-detail-current">{{ sensorCurrentValue }}</strong>
          <strong v-if="component === 'geo_location'" class="geo-location-detail-current">{{ geoLocationCurrentValue }}</strong>
          <strong v-if="component === 'device_tracker'" class="device-tracker-detail-current">{{ deviceTrackerCurrentState }}</strong>
          <strong v-if="component === 'zone'" class="zone-detail-current">{{ zoneCurrentValue }}</strong>
          <button v-if="component === 'button'" type="button" class="button-detail-press" :disabled="busy || !canPress || !entity.available" @click="call('press')">{{ t('action.press') }}</button>
          <button v-if="component === 'scene'" type="button" class="scene-header-activate" :disabled="busy || !canActivateScene || !entity.available" @click="call('activate')">{{ t('action.activate') }}</button>
          <RemoteDetailControl v-if="component === 'remote'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
          <AutomationToggleControl v-if="component === 'automation'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
          <button class="close" :aria-label="t('detail.close')" @click="$emit('close')">×</button>
        </header>
        <div v-if="!['sensor', 'geo_location', 'device_tracker', 'zone', 'weather', 'button', 'event', 'scene', 'script', 'number', 'date', 'datetime', 'text', 'select', 'image', 'camera', 'calendar', 'time', 'timer', 'schedule', 'counter', 'todo', 'binary_sensor', 'remote', 'automation'].includes(component)" class="hero-state"><strong>{{ heroState }}</strong><span>{{ relativeTime(entity.lastUpdated, t) }}</span></div>

        <nav v-if="!['button', 'event', 'scene', 'script', 'number', 'date', 'datetime', 'text', 'select', 'image', 'camera', 'calendar', 'geo_location', 'device_tracker', 'zone', 'time', 'timer', 'schedule', 'counter', 'todo', 'binary_sensor', 'remote', 'automation'].includes(component)" class="detail-tabs">
          <button v-if="hasControls" type="button" :class="{ active: tab === 'control' }" @click="tab = 'control'">{{ t('detail.controls') }}</button>
          <button type="button" :class="{ active: tab === 'history' }" @click="tab = 'history'">{{ t('detail.history') }}</button>
          <button type="button" :class="{ active: tab === 'info' }" @click="tab = 'info'">{{ t('detail.info') }}</button>
          <button v-if="hasPixelMug" type="button" :class="{ active: tab === 'pixelmug' }" @click="tab = 'pixelmug'">{{ t('pixelMug.tab') }}</button>
        </nav>

        <template v-if="component === 'button'">
          <ButtonHistoryPanel :entity="entity" :load="loadHistory" />
          <p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
        </template>

        <EventHistoryPanel v-else-if="component === 'event'" :entity="entity" :load="loadHistory" />
        <template v-else-if="component === 'scene'"><SceneDetailControl :entity="entity" :snapshot="snapshot" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <template v-else-if="component === 'script'"><ScriptDetailControl :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <NumberHistoryPanel v-else-if="component === 'number'" :entity="entity" :load="loadHistory" />
        <DateDetailControl v-else-if="component === 'date'" :entity="entity" :busy="busy" :can-set="Boolean(canSetDate)" @call="(method, params) => call(method, params)" />
        <DateTimeDetailControl v-else-if="component === 'datetime'" :entity="entity" :busy="busy" :can-set="Boolean(canSetDateTime)" @call="(method, params) => call(method, params)" />
        <template v-else-if="component === 'text'"><TextHistoryPanel :entity="entity" :load="loadHistory" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <template v-else-if="component === 'select'"><SelectHistoryPanel :entity="entity" :load="loadHistory" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <section v-else-if="component === 'image'" class="image-detail-view"><p v-if="imageLoading" class="history-status">{{ t('image.loading') }}</p><p v-else-if="imageError" class="history-status error">{{ imageError }}</p><img v-else-if="imageSrc" :src="imageSrc" :alt="entity.name || entity.entityId" /></section>
        <CameraDetailControl v-else-if="component === 'camera'" :entity="entity" :load-snapshot="loadCameraSnapshot" />
        <TimeDetailControl v-else-if="component === 'time'" :entity="entity" :busy="busy" :can-set="Boolean(canSetTime)" @call="(method, params) => call(method, params)" />
        <template v-else-if="component === 'timer'"><TimerDetailControl :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <template v-else-if="component === 'counter'"><CounterDetailControl :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>
        <TodoDetailControl v-else-if="component === 'todo'" :entity="entity" :load-items="loadTodoItems" :call-action="callEntityAction" :can-add="availableAction(snapshot, entity, 'addItem')" :can-update="availableAction(snapshot, entity, 'updateItem')" :can-remove-completed="availableAction(snapshot, entity, 'removeCompletedItems')" />
        <BinarySensorHistoryPanel v-else-if="['binary_sensor', 'schedule', 'calendar'].includes(component)" :entity="entity" :load="loadHistory" />
        <SensorHistoryPanel v-else-if="component === 'geo_location'" :entity="entity" :load="loadHistory" />
        <DeviceTrackerHistoryPanel v-else-if="component === 'device_tracker'" :entity="entity" :load="loadHistory" />
        <SensorHistoryPanel v-else-if="component === 'zone'" :entity="entity" :load="loadHistory" :unit-override="t('zone.peopleInZone')" plain-state />
        <p v-else-if="component === 'remote'" class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
        <template v-else-if="component === 'automation'"><AutomationDetailControl :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" /><p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p></template>

        <template v-else-if="tab === 'control'">
        <AlarmControlPanelDetailControl v-if="component === 'alarm_control_panel'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <LawnMowerDetailControl v-else-if="component === 'lawn_mower'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <ValveDetailControl v-else-if="component === 'valve'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <VacuumDetailControl v-else-if="component === 'vacuum'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <FanDetailControl v-else-if="component === 'fan'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <WaterHeaterDetailControl v-else-if="component === 'water_heater'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <HumidifierDetailControl v-else-if="component === 'humidifier'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <ClimateDetailControl v-else-if="component === 'climate'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <WeatherDetailControl v-else-if="component === 'weather'" :entity="entity" :load-forecast="loadForecast" />
        <MediaPlayerDetailControl v-else-if="component === 'media_player'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <SirenDetailControl v-else-if="component === 'siren'" :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <DetailPrimaryControl v-else :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />
        <GroupMemberList v-if="entity.capabilities?.members?.entityIds?.length || entity.attributes?.entity_id?.length" :entity="entity" :snapshot="snapshot" />

        <section v-if="actions.length"><h3>{{ t('detail.controls') }}</h3><div class="actions">
          <template v-for="([method, schema]) in actions" :key="method">
            <button v-if="Object.keys(schema.params || {}).length === 0" class="action" :class="schema.ui?.dangerous ? 'danger' : (simplePrimary(method) ? 'primary' : '')" :disabled="busy" @click="call(method)">{{ label(method) }}</button>
            <ActionForm v-else :entity="entity" :method="method" :schema="schema" :busy="busy" @call="(calledMethod, params) => call(calledMethod, params)" />
          </template>
        </div></section>
        <p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
        </template>

        <SensorHistoryPanel v-else-if="tab === 'history' && component === 'sensor'" :entity="entity" :load="loadHistory" />
        <HistoryPanel v-else-if="tab === 'history'" :entity="entity" :load="loadHistory" />
        <PixelMugSettingsPanel v-else-if="tab === 'pixelmug'" :entity="entity" :setting="pixelMugSetting" :load="loadPixelMugSetting" :sync="syncPixelMugSetting" />

        <section v-else class="entity-info-panel"><h3>{{ t('detail.entityInfo') }}</h3><dl><template v-for="([key, value]) in attributes" :key="key"><dt>{{ fieldLabel(key) }}</dt><dd>{{ formatValue(value) }}</dd></template></dl></section>
      </article>
    </div>
  </Teleport>
</template>
