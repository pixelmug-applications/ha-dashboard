<script setup>
import { ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { groupGlyph } from "../presentation.js";
import MdiIcon from "../ha-ui/MdiIcon.vue";
import EntityCard from "./EntityCard.vue";

const props = defineProps({ group: { type: Object, required: true }, snapshot: { type: Object, required: true }, forceExpanded: Boolean });
defineEmits(["open", "call"]);
const { t } = useI18n();
const expanded = ref(props.forceExpanded);
watch(() => props.forceExpanded, (value) => { if (value) expanded.value = true; });
</script>

<template>
  <section class="group" :class="{ expanded }">
    <button class="group-header" type="button" :aria-expanded="expanded" @click="expanded = !expanded">
      <div class="group-icon"><MdiIcon v-if="group.icon?.startsWith('mdi:')" :icon="group.icon" :size="20" /><template v-else>{{ groupGlyph(group) }}</template></div>
      <div><h2>{{ group.name }}</h2><p>{{ t('browse.entities', { count: group.entities.length }) }}</p></div>
      <span class="chevron">›</span>
    </button>
    <div v-if="expanded" class="entity-grid">
      <EntityCard v-for="entity in group.entities" :key="entity.entityId" :entity="entity" :snapshot="snapshot" @open="$emit('open', $event)" @call="(...args) => $emit('call', ...args)" />
      <p v-if="group.entities.length === 0" class="no-entities">{{ t('browse.noEntities') }}</p>
    </div>
  </section>
</template>
