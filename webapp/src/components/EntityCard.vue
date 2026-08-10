<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { stateDisplay } from "../../model.js";
import EntityIcon from "../ha-ui/EntityIcon.vue";
import TileFeature from "../ha-ui/TileFeature.vue";
import { entitySecondaryInfo, resolveEntityAppearance } from "../ha-ui/entityAppearance.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
const emit = defineEmits(["open", "call"]);
const { t } = useI18n();
const appearance = computed(() => resolveEntityAppearance(props.snapshot, props.entity));
const secondary = computed(() => entitySecondaryInfo(props.entity, t, stateDisplay));
</script>

<template>
  <article class="entity-card ha-tile-card" :class="{ active: appearance.active, unavailable: appearance.unavailable }" :style="{ '--tile-color': appearance.color }" tabindex="0" @click="$emit('open', entity)" @keydown.enter="$emit('open', entity)" @keydown.space.prevent="$emit('open', entity)">
    <div class="tile-main">
      <EntityIcon :entity="entity" :snapshot="snapshot" :size="25" />
      <div class="tile-info"><strong>{{ entity.name || entity.entityId }}</strong><span>{{ secondary }}</span></div>
    </div>
    <TileFeature :entity="entity" :snapshot="snapshot" @call="(method, params) => emit('call', entity, method, params)" />
  </article>
</template>
