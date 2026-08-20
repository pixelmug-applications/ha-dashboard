<script setup>
import { computed, ref, watch } from "vue";
import { useI18n } from "../i18n.js";
import MdiIcon from "./MdiIcon.vue";
import { extractTodoItems, formatTodoDue, todoItemCompleted } from "./todoPresentation.js";

const props = defineProps({
  entity: { type: Object, required: true },
  loadItems: { type: Function, required: true },
  callAction: { type: Function, required: true },
  canAdd: Boolean,
  canUpdate: Boolean,
  canRemoveCompleted: Boolean,
});
const { t, locale } = useI18n();
const items = ref([]);
const draft = ref("");
const loading = ref(false);
const error = ref("");
const pending = ref(new Set());
const menuOpen = ref(false);
const removing = ref(false);
let requestId = 0;

const activeItems = computed(() => items.value.filter((item) => !todoItemCompleted(item)));
const completedItems = computed(() => items.value.filter(todoItemCompleted));

watch(() => props.entity.entityId, () => refresh(), { immediate: true });

async function refresh() {
  const current = ++requestId;
  loading.value = true;
  error.value = "";
  try {
    const result = await props.loadItems(props.entity);
    if (current === requestId) items.value = extractTodoItems(result, props.entity.entityId);
  } catch (cause) {
    if (current === requestId) error.value = cause?.message || t("todo.loadFailed");
  } finally {
    if (current === requestId) loading.value = false;
  }
}

async function addItem() {
  const summary = draft.value.trim();
  if (!summary || !props.canAdd) return;
  draft.value = "";
  error.value = "";
  try {
    await props.callAction(props.entity, "addItem", { item: summary });
    await refresh();
  } catch (cause) {
    draft.value = summary;
    error.value = cause?.message || t("todo.addFailed");
  }
}

async function toggleItem(item) {
  if (!props.canUpdate) return;
  const key = item.uid || item.summary;
  const previous = item.status;
  const status = todoItemCompleted(item) ? "needs_action" : "completed";
  pending.value = new Set(pending.value).add(key);
  item.status = status;
  error.value = "";
  try {
    await props.callAction(props.entity, "updateItem", { item: key, status });
    await refresh();
  } catch (cause) {
    item.status = previous;
    error.value = cause?.message || t("todo.updateFailed");
  } finally {
    const next = new Set(pending.value); next.delete(key); pending.value = next;
  }
}

async function removeCompleted() {
  if (!props.canRemoveCompleted || removing.value) return;
  menuOpen.value = false;
  removing.value = true;
  error.value = "";
  const previous = items.value;
  items.value = activeItems.value;
  try {
    await props.callAction(props.entity, "removeCompletedItems", {});
    await refresh();
  } catch (cause) {
    items.value = previous;
    error.value = cause?.message || t("todo.removeFailed");
  } finally {
    removing.value = false;
  }
}
</script>

<template>
  <section class="todo-detail-control">
    <form class="todo-add-field" @submit.prevent="addItem">
      <input v-model="draft" type="text" :placeholder="t('todo.addItem')" :aria-label="t('todo.addItem')" :disabled="!canAdd || !entity.available" />
      <button type="submit" :aria-label="t('todo.addItem')" :disabled="!draft.trim() || !canAdd || !entity.available"><MdiIcon icon="mdi:plus" :size="30" /></button>
    </form>

    <p v-if="loading && !items.length" class="todo-status">{{ t('todo.loading') }}</p>
    <div v-else class="todo-list-section">
      <h3>{{ t('todo.active') }}</h3>
      <ul v-if="activeItems.length" class="todo-items">
        <li v-for="item in activeItems" :key="item.uid || item.summary">
          <button class="todo-checkbox" type="button" :aria-label="t('todo.complete', { item: item.summary })" :disabled="!canUpdate || pending.has(item.uid || item.summary)" @click="toggleItem(item)"><MdiIcon v-if="todoItemCompleted(item)" icon="mdi:check" :size="20" /></button>
          <div><strong>{{ item.summary }}</strong><span v-if="item.description">{{ item.description }}</span><small v-if="formatTodoDue(item, locale)"><MdiIcon icon="mdi:clock-outline" :size="14" />{{ formatTodoDue(item, locale) }}</small></div>
        </li>
      </ul>
      <p v-else class="todo-empty">{{ t('todo.empty') }}</p>

      <section v-if="completedItems.length" class="todo-completed-section">
        <header>
          <h3>{{ t('todo.completed') }}</h3>
          <div class="todo-completed-menu">
            <button type="button" class="todo-menu-trigger" :aria-label="t('todo.completedActions')" :aria-expanded="menuOpen" @click="menuOpen = !menuOpen"><MdiIcon icon="mdi:dots-vertical" :size="28" /></button>
            <button v-if="menuOpen" type="button" class="todo-remove-completed" :disabled="!canRemoveCompleted || removing" @click="removeCompleted"><MdiIcon icon="mdi:delete-sweep" :size="23" />{{ t('todo.removeCompleted') }}</button>
          </div>
        </header>
        <ul class="todo-items completed">
          <li v-for="item in completedItems" :key="item.uid || item.summary">
            <button class="todo-checkbox checked" type="button" :aria-label="t('todo.restore', { item: item.summary })" :disabled="!canUpdate || pending.has(item.uid || item.summary)" @click="toggleItem(item)"><MdiIcon icon="mdi:check" :size="20" /></button>
            <div><strong>{{ item.summary }}</strong><span v-if="item.description">{{ item.description }}</span><small v-if="formatTodoDue(item, locale)"><MdiIcon icon="mdi:clock-outline" :size="14" />{{ formatTodoDue(item, locale) }}</small></div>
          </li>
        </ul>
      </section>
    </div>
    <p v-if="error" class="todo-status error" role="alert">{{ error }}</p>
  </section>
</template>
