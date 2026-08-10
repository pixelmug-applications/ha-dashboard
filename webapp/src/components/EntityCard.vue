<script setup>
import { useI18n } from "../i18n.js";
import { isActive, quickActions, stateDisplay } from "../../model.js";
import { domainGlyph } from "../presentation.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
const emit = defineEmits(["open", "call"]);
const { t } = useI18n();

function label(method) {
  if (method === "setBrightness") return stateDisplay(props.entity, t);
  return t(`action.${method}`, method);
}

function quick(method) {
  if (["setBrightness", "setTemperature", "setPercentage"].includes(method)) emit("open", props.entity);
  else emit("call", props.entity, method, {});
}
</script>

<template>
  <article class="entity-card" :class="{ active: isActive(entity), unavailable: !entity.available }" tabindex="0" @click="$emit('open', entity)" @keydown.enter="$emit('open', entity)" @keydown.space.prevent="$emit('open', entity)">
    <div class="card-main">
      <div class="entity-icon">{{ domainGlyph(entity.domain) }}</div>
      <div class="entity-copy"><strong>{{ entity.name || entity.entityId }}</strong><span>{{ t(`domain.${entity.domain}`, entity.domain) }}</span></div>
      <div class="state">{{ stateDisplay(entity, t) }}</div>
    </div>
    <div class="quick-actions">
      <button v-for="(action, index) in quickActions(snapshot, entity)" :key="action.method" type="button" class="quick" :class="{ primary: index === 0 }" @click.stop="quick(action.method)">{{ label(action.method) }}</button>
    </div>
  </article>
</template>
