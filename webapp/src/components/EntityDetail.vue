<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { availableAction, entityCatalog, stateDisplay } from "../../model.js";
import { formatValue, relativeTime } from "../presentation.js";
import EntityIcon from "../ha-ui/EntityIcon.vue";
import HistoryPanel from "../ha-ui/HistoryPanel.vue";
import DetailPrimaryControl from "../ha-ui/DetailPrimaryControl.vue";
import { detailControlMethods } from "../ha-ui/detailControlMethods.js";
import ActionForm from "./ActionForm.vue";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true }, busy: Boolean, message: { type: Object, default: () => ({}) }, loadHistory: { type: Function, required: true } });
const emit = defineEmits(["close", "call"]);
const { t, te } = useI18n();
const contract = computed(() => entityCatalog(props.snapshot, props.entity));
const allActions = computed(() => Object.entries(contract.value.actions || {}).filter(([method]) => availableAction(props.snapshot, props.entity, method)));
const handledMethods = computed(() => detailControlMethods(props.snapshot, props.entity));
const actions = computed(() => allActions.value.filter(([method]) => !handledMethods.value.has(method)));
const attributes = computed(() => [["state", props.entity.state], ...Object.entries(props.entity.attributes || {}).filter(([key]) => !["friendly_name", "icon"].includes(key))]);
const tab = ref("control");

watch(() => props.entity.entityId, () => { tab.value = allActions.value.length ? "control" : "history"; }, { immediate: true });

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
          <EntityIcon :entity="entity" :snapshot="snapshot" :size="27" />
          <div><h2>{{ entity.name || entity.entityId }}</h2><p>{{ entity.entityId }}</p></div>
          <button class="close" :aria-label="t('detail.close')" @click="$emit('close')">×</button>
        </header>
        <div class="hero-state"><strong>{{ stateDisplay(entity, t) }}</strong><span>{{ relativeTime(entity.lastUpdated, t) }}</span></div>

        <nav class="detail-tabs">
          <button v-if="allActions.length" type="button" :class="{ active: tab === 'control' }" @click="tab = 'control'">{{ t('detail.controls') }}</button>
          <button type="button" :class="{ active: tab === 'history' }" @click="tab = 'history'">{{ t('detail.history') }}</button>
          <button type="button" :class="{ active: tab === 'info' }" @click="tab = 'info'">{{ t('detail.info') }}</button>
        </nav>

        <template v-if="tab === 'control'">
        <DetailPrimaryControl :entity="entity" :snapshot="snapshot" :busy="busy" @call="(method, params) => call(method, params)" />

        <section v-if="actions.length"><h3>{{ t('detail.controls') }}</h3><div class="actions">
          <template v-for="([method, schema]) in actions" :key="method">
            <button v-if="Object.keys(schema.params || {}).length === 0" class="action" :class="schema.ui?.dangerous ? 'danger' : (simplePrimary(method) ? 'primary' : '')" :disabled="busy" @click="call(method)">{{ label(method) }}</button>
            <ActionForm v-else :entity="entity" :method="method" :schema="schema" :busy="busy" @call="(calledMethod, params) => call(calledMethod, params)" />
          </template>
        </div></section>
        <p class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
        </template>

        <HistoryPanel v-else-if="tab === 'history'" :entity="entity" :load="loadHistory" />

        <section v-else class="entity-info-panel"><h3>{{ t('detail.entityInfo') }}</h3><dl><template v-for="([key, value]) in attributes" :key="key"><dt>{{ fieldLabel(key) }}</dt><dd>{{ formatValue(value) }}</dd></template></dl></section>
      </article>
    </div>
  </Teleport>
</template>
