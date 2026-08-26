<script setup>
import { onMounted, reactive, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import { defaultPixelMugSetting, normalizePixelMugSetting } from "../pixelMugConfig.js";

const props = defineProps({
  entity: { type: Object, required: true },
  setting: { type: Object, default: undefined },
  load: { type: Function, required: true },
  sync: { type: Function, required: true },
});
const { t } = useI18n();
const form = reactive(defaultPixelMugSetting(props.entity));
const busy = ref(false);
const loading = ref(true);
const error = ref("");
const saved = ref(false);

watch(() => [props.entity.entityId, props.setting], () => {
  Object.assign(form, defaultPixelMugSetting(props.entity), props.setting || {});
  if (!form.enabled) { form.notificationsEnabled = false; form.soundEnabled = false; }
  if (!form.notificationsEnabled) form.soundEnabled = false;
  error.value = "";
  saved.value = false;
}, { immediate: true, deep: true });

onMounted(async () => {
  error.value = "";
  try {
    const value = await props.load(props.entity);
    Object.assign(form, defaultPixelMugSetting(props.entity), value || {});
  } catch (cause) {
    error.value = cause?.message || String(cause);
  } finally {
    loading.value = false;
  }
});

function disableChildren() {
  if (!form.enabled) { form.notificationsEnabled = false; form.soundEnabled = false; }
}
function disableSound() { if (!form.notificationsEnabled) form.soundEnabled = false; }
async function save() {
  busy.value = true; error.value = ""; saved.value = false;
  try {
    const value = normalizePixelMugSetting(props.entity, form);
    await props.sync(props.entity, value);
    Object.assign(form, value);
    saved.value = true;
  } catch (cause) {
    error.value = cause?.message || String(cause);
  } finally { busy.value = false; }
}
</script>

<template>
  <section class="pixelmug-settings-panel" :aria-busy="loading">
    <header><h3>{{ t('pixelMug.title') }}</h3><p>{{ t(entity.domain === 'sensor' ? 'pixelMug.sensorDescription' : 'pixelMug.description') }}</p></header>
    <fieldset class="pixelmug-settings-fields" :disabled="loading">
      <label class="pixelmug-setting-row">
        <span><strong>{{ t('pixelMug.carousel') }}</strong><small>{{ t('pixelMug.carouselHint') }}</small></span>
        <input v-model="form.enabled" type="checkbox" @change="disableChildren" /><i aria-hidden="true"></i>
      </label>
      <template v-if="form.enabled">
        <label class="pixelmug-name-field"><span>{{ t('pixelMug.displayName') }}</span><input v-model.trim="form.displayName" type="text" maxlength="48" :placeholder="entity.name || entity.entityId" /></label>
        <label v-if="entity.domain !== 'sensor'" class="pixelmug-setting-row">
          <span><strong>{{ t('pixelMug.notifications') }}</strong><small>{{ t('pixelMug.notificationsHint') }}</small></span>
          <input v-model="form.notificationsEnabled" type="checkbox" @change="disableSound" /><i aria-hidden="true"></i>
        </label>
        <label v-if="entity.domain !== 'sensor' && form.notificationsEnabled" class="pixelmug-setting-row">
          <span><strong>{{ t('pixelMug.sound') }}</strong><small>{{ t('pixelMug.soundHint') }}</small></span>
          <input v-model="form.soundEnabled" type="checkbox" /><i aria-hidden="true"></i>
        </label>
      </template>
    </fieldset>
    <p v-if="loading" class="pixelmug-sync-status">{{ t('pixelMug.loading') }}</p>
    <button class="pixelmug-sync-button" type="button" :disabled="loading || busy || (form.enabled && !form.displayName.trim())" @click="save">{{ busy ? t('pixelMug.syncing') : t('pixelMug.sync') }}</button>
    <p v-if="error" class="pixelmug-sync-status error">{{ error }}</p>
    <p v-else-if="saved" class="pixelmug-sync-status">{{ t('pixelMug.synced') }}</p>
  </section>
</template>
