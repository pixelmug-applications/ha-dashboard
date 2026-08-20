<script setup>
import { computed } from "vue";
import { useI18n } from "../i18n.js";
import { stateDisplay } from "../../model.js";
import EntityIcon from "./EntityIcon.vue";
import { entitySecondaryInfo, resolveEntityAppearance } from "./entityAppearance.js";

const props = defineProps({ entity: { type: Object, required: true }, snapshot: { type: Object, required: true } });
const { t } = useI18n();

const memberIds = computed(() => props.entity.capabilities?.members?.entityIds || props.entity.attributes?.entity_id || []);
const members = computed(() => memberIds.value.map((entityId) => {
  const entity = props.snapshot.entities?.find((item) => item.entityId === entityId);
  const area = entity?.areaId
    ? props.snapshot.registries?.areas?.find((item) => (item.area_id || item.id) === entity.areaId)
    : undefined;
  return {
    entityId,
    entity,
    appearance: entity ? resolveEntityAppearance(props.snapshot, entity) : undefined,
    name: entity?.name || entityId,
    state: entity ? entitySecondaryInfo(entity, t, stateDisplay) : t("state.unknown"),
    area: area?.name || area?.name_by_user,
  };
}));
</script>

<template>
  <section v-if="members.length" class="group-member-list">
    <article v-for="member in members" :key="member.entityId" class="group-member" :style="{ '--member-color': member.appearance?.color || 'var(--state-unavailable-color, #9e9e9e)' }">
      <EntityIcon v-if="member.entity" :entity="member.entity" :snapshot="snapshot" :size="22" framed />
      <span v-else class="group-member-placeholder">?</span>
      <div>
        <strong>{{ member.name }}</strong>
        <span>{{ [member.state, member.area].filter(Boolean).join(' · ') }}</span>
      </div>
    </article>
  </section>
</template>
