<script setup>
import { ref, watch } from "vue";
import MdiIcon from "./MdiIcon.vue";

const props = defineProps({ entity: { type: Object, required: true }, busy: Boolean, canSet: Boolean });
const emit = defineEmits(["call"]);
const open = ref(false);
const selected = ref("");
watch(() => props.entity.capabilities?.selection?.value ?? props.entity.state, (value) => { selected.value = String(value ?? ""); }, { immediate: true });

function choose(option) {
  open.value = false;
  if (!props.canSet || option === selected.value) return;
  selected.value = option;
  emit("call", "selectOption", { option });
}
function leave(event) { if (!event.currentTarget.contains(event.relatedTarget)) open.value = false; }
</script>

<template>
  <div class="select-detail-control" @focusout="leave">
    <button type="button" :disabled="busy || !canSet || !entity.available" :aria-expanded="open" @click="open = !open"><span>{{ selected }}</span><MdiIcon icon="mdi:menu-down" :size="24" /></button>
    <div v-if="open" class="select-detail-menu" role="listbox">
      <button v-for="option in entity.capabilities?.selection?.options || []" :key="option" type="button" role="option" :aria-selected="option === selected" :class="{ selected: option === selected }" @click="choose(option)">{{ option }}</button>
    </div>
  </div>
</template>
