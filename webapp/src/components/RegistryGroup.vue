<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { groupGlyph } from "../presentation.js";
import MdiIcon from "../ha-ui/MdiIcon.vue";
import EntityCard from "./EntityCard.vue";

const props = defineProps({ group: { type: Object, required: true }, snapshot: { type: Object, required: true }, loadCameraSnapshot: { type: Function, required: true }, pixelMugEntityIds: { type: Set, required: true }, pixelMugBusyEntityIds: { type: Set, required: true }, forceExpanded: Boolean, areaCard: Boolean, deviceLayout: Boolean });
defineEmits(["open", "call", "pixelmug"]);
const { t } = useI18n();
const groupName = computed(() => props.group.id === "__helpers__" ? t("view.helpers") : props.group.name);
const expanded = ref(props.forceExpanded);
watch(() => props.forceExpanded, (value) => { if (value) expanded.value = true; });
</script>

<template>
  <section class="group" :class="{ expanded, 'area-card': areaCard, 'device-group': deviceLayout }">
    <button v-if="areaCard" class="area-card-header" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      <div class="area-card-visual"><MdiIcon v-if="group.icon?.startsWith('mdi:')" :icon="group.icon" :size="28" /><template v-else>{{ groupGlyph(group) }}</template></div>
      <div class="area-card-info"><h2>{{ groupName }}</h2><p>{{ t('browse.entities', { count: group.entities.length }) }}</p></div>
      <span class="chevron">›</span>
    </button>
    <button v-else class="group-header" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      <div class="group-icon"><MdiIcon v-if="group.icon?.startsWith('mdi:')" :icon="group.icon" :size="20" /><template v-else>{{ groupGlyph(group) }}</template></div>
      <div><h2>{{ groupName }}</h2><p>{{ t('browse.entities', { count: group.entities.length }) }}</p></div>
      <span class="chevron">›</span>
    </button>
    <div v-if="expanded" class="entity-grid">
      <EntityCard v-for="entity in group.entities" :key="entity.entityId" :entity="entity" :snapshot="snapshot" :load-camera-snapshot="loadCameraSnapshot" :pixel-mug-selected="pixelMugEntityIds.has(entity.entityId)" :pixel-mug-busy="pixelMugBusyEntityIds.has(entity.entityId)" @open="$emit('open', $event)" @call="(...args) => $emit('call', ...args)" @pixelmug="(...args) => $emit('pixelmug', ...args)" />
      <p v-if="group.entities.length === 0" class="no-entities">{{ t('browse.noEntities') }}</p>
    </div>
  </section>
</template>
