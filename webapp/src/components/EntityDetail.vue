<script setup>
import { computed, reactive, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCatalog, stateDisplay } from "../../model.js";
import { domainGlyph, formatValue, hexToRgb, relativeTime, rgbToHex } from "../presentation.js";
import ActionForm from "./ActionForm.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean, message: { type: Object, default: () => ({}) } });
const emit = defineEmits(["close", "call"]);
const { t, te } = useI18n();
const controls = reactive({});
const contract = computed(() => entityCatalog(props.snapshot, props.entity));
const actions = computed(() => Object.entries(contract.value.actions || {}).filter(([method]) => availableAction(props.snapshot, props.entity, method)));
const attributes = computed(() => [["state", props.entity.state], ...Object.entries(props.entity.attributes || {}).filter(([key]) => !["friendly_name", "icon"].includes(key))]);

function syncControls() {
  const a = props.entity.attributes || {};
  Object.assign(controls, {
    brightness: Math.max(1, Math.round((Number(a.brightness) || 128) / 255 * 100)),
    color: rgbToHex(a.rgb_color || [255, 180, 100]),
    kelvin: a.color_temp_kelvin || 4000,
    temperature: a.temperature ?? 22,
    position: a.current_position ?? 50,
    percentage: a.percentage ?? 50,
    volume: a.volume_level ?? .5,
    humidity: a.humidity ?? 50,
  });
}
watch(() => [props.entity.entityId, props.entity.state, props.entity.attributes], syncControls, { immediate: true, deep: true });

function has(method) { return Boolean(availableAction(props.snapshot, props.entity, method)); }
function label(method) { return te(`action.${method}`) ? t(`action.${method}`) : method; }
function fieldLabel(name) { return te(`field.${name}`) ? t(`field.${name}`) : name.replaceAll("_", " "); }
function simplePrimary(method) { return [props.entity.state === "on" ? "turnOff" : "turnOn", "play", "start", "activate", "run", "press"].includes(method); }
function call(method, params = {}) { emit("call", props.entity, method, params); }
</script>

<template>
  <Teleport to="body">
    <div class="detail-dialog" role="presentation" @click.self="$emit('close')">
      <article class="detail-sheet" role="dialog" aria-modal="true" :aria-label="entity.name || entity.entityId">
        <header class="detail-header">
          <div class="entity-icon">{{ domainGlyph(entity.domain) }}</div>
          <div><h2>{{ entity.name || entity.entityId }}</h2><p>{{ entity.entityId }}</p></div>
          <button class="close" :aria-label="t('detail.close')" @click="$emit('close')">×</button>
        </header>
        <div class="hero-state"><strong>{{ stateDisplay(entity, t) }}</strong><span>{{ relativeTime(entity.lastUpdated, t) }}</span></div>

        <section class="primary-controls">
          <div v-if="entity.domain === 'light' && has('setBrightness')" class="primary-control"><label>{{ t('field.brightness') }}<output>{{ controls.brightness }}%</output></label><input v-model.number="controls.brightness" type="range" min="1" max="100" @change="call('setBrightness', { percent: controls.brightness })" /></div>
          <div v-if="entity.domain === 'light' && has('setColor')" class="primary-control color-row"><span>{{ t('field.color') }}</span><input v-model="controls.color" type="color" @change="call('setColor', { rgb_color: hexToRgb(controls.color) })" /></div>
          <div v-if="entity.domain === 'light' && has('setColorTemperature')" class="primary-control"><label>{{ t('action.setColorTemperature') }}<output>{{ controls.kelvin }} K</output></label><input v-model.number="controls.kelvin" type="range" :min="entity.attributes?.min_color_temp_kelvin || 2000" :max="entity.attributes?.max_color_temp_kelvin || 6500" step="50" @change="call('setColorTemperature', { kelvin: controls.kelvin })" /></div>
          <div v-if="entity.domain === 'climate' && has('setTemperature')" class="primary-control"><label>{{ t('field.targetTemperature') }}<output>{{ controls.temperature }}°</output></label><input v-model.number="controls.temperature" type="range" :min="entity.attributes?.min_temp || 7" :max="entity.attributes?.max_temp || 35" :step="entity.attributes?.target_temp_step || .5" @change="call('setTemperature', { temperature: controls.temperature })" /></div>
          <div v-if="['cover', 'valve'].includes(entity.domain) && has('setPosition')" class="primary-control"><label>{{ t('field.position') }}<output>{{ controls.position }}%</output></label><input v-model.number="controls.position" type="range" min="0" max="100" @change="call('setPosition', { position: controls.position })" /></div>
          <div v-if="entity.domain === 'fan' && has('setPercentage')" class="primary-control"><label>{{ t('field.speed') }}<output>{{ controls.percentage }}%</output></label><input v-model.number="controls.percentage" type="range" min="0" max="100" :step="entity.attributes?.percentage_step || 1" @change="call('setPercentage', { percentage: controls.percentage })" /></div>
          <div v-if="entity.domain === 'media_player' && has('setVolume')" class="primary-control"><label>{{ t('field.volume') }}<output>{{ Math.round(controls.volume * 100) }}%</output></label><input v-model.number="controls.volume" type="range" min="0" max="1" step=".01" @change="call('setVolume', { level: controls.volume })" /></div>
          <div v-if="entity.domain === 'humidifier' && has('setHumidity')" class="primary-control"><label>{{ t('field.targetHumidity') }}<output>{{ controls.humidity }}%</output></label><input v-model.number="controls.humidity" type="range" :min="entity.attributes?.min_humidity || 0" :max="entity.attributes?.max_humidity || 100" @change="call('setHumidity', { humidity: controls.humidity })" /></div>
        </section>

        <section v-if="actions.length"><h3>{{ t('detail.controls') }}</h3><div class="actions">
          <template v-for="([method, schema]) in actions" :key="method">
            <button v-if="Object.keys(schema.params || {}).length === 0" class="action" :class="schema.ui?.dangerous ? 'danger' : (simplePrimary(method) ? 'primary' : '')" :disabled="busy" @click="call(method)">{{ label(method) }}</button>
            <ActionForm v-else :entity="entity" :method="method" :schema="schema" :busy="busy" @call="(calledMethod, params) => call(calledMethod, params)" />
          </template>
        </div></section>

        <details class="attributes"><summary>{{ t('detail.info') }}</summary><dl><template v-for="([key, value]) in attributes" :key="key"><dt>{{ fieldLabel(key) }}</dt><dd>{{ formatValue(value) }}</dd></template></dl></details>
        <p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
      </article>
    </div>
  </Teleport>
</template>
