<script setup>
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "../i18n.js";

const props = defineProps({ entity: { type: Object, required: true }, loadSnapshot: { type: Function, required: true } });
const { t, locale } = useI18n();
const snapshot = ref();
const loading = ref(false);
const error = ref("");
let loadSequence = 0;

const src = computed(() => snapshot.value?.data ? `data:${snapshot.value.contentType || "image/jpeg"};base64,${snapshot.value.data}` : "");
const updatedAt = computed(() => {
  const date = new Date(snapshot.value?.updatedAt || "");
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat(locale.value, { dateStyle: "medium", timeStyle: "short" }).format(date);
});

async function refresh() {
  if (!props.entity.available || props.entity.capabilities?.snapshot?.supported === false) {
    error.value = t("camera.unavailable");
    return;
  }
  const sequence = ++loadSequence;
  loading.value = true;
  error.value = "";
  try {
    const result = await props.loadSnapshot(props.entity, { width: 1280, height: 720, force: true });
    if (sequence === loadSequence) snapshot.value = result;
  } catch (cause) {
    if (sequence === loadSequence) error.value = cause?.message || t("camera.failed");
  } finally {
    if (sequence === loadSequence) loading.value = false;
  }
}

watch(() => props.entity.entityId, refresh, { immediate: true });
onBeforeUnmount(() => { loadSequence += 1; });
</script>

<template>
  <section class="camera-detail-control">
    <div class="camera-snapshot">
      <img v-if="src" :src="src" :alt="entity.name || entity.entityId" />
      <p v-else-if="loading" class="history-status">{{ t('camera.loading') }}</p>
      <p v-else class="history-status" :class="{ error: error }">{{ error || t('camera.empty') }}</p>
      <div v-if="src && loading" class="camera-loading-overlay">{{ t('camera.loading') }}</div>
    </div>
    <footer>
      <span>{{ updatedAt ? t('camera.updated', { time: updatedAt }) : '' }}</span>
      <button type="button" :disabled="loading || !entity.available || entity.capabilities?.snapshot?.supported === false" @click="refresh">{{ t('camera.refresh') }}</button>
    </footer>
    <p v-if="src && error" class="history-status error">{{ error }}</p>
  </section>
</template>
