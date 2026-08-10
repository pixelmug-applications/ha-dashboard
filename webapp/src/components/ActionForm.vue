<script setup>
import { computed, reactive, watch } from "vue";
import { useI18n } from "../i18n.js";
import { actionInitialParams } from "../../model.js";

const props = defineProps({ entity: { type: Object, required: true }, method: { type: String, required: true }, schema: { type: Object, required: true }, busy: Boolean });
const emit = defineEmits(["call"]);
const { t, te } = useI18n();
const values = reactive({});
const fields = computed(() => Object.entries(props.schema.params || {}));

function reset() {
  for (const key of Object.keys(values)) delete values[key];
  Object.assign(values, actionInitialParams(props.entity, props.method, props.schema));
}
watch(() => [props.entity.entityId, props.entity.state, props.schema], reset, { immediate: true, deep: true });

function fieldLabel(name) { return te(`field.${name}`) ? t(`field.${name}`) : name.replaceAll("_", " "); }
function actionLabel() { return te(`action.${props.method}`) ? t(`action.${props.method}`) : props.method; }
function optionsFor(name, definition) {
  return definition.options || props.entity.attributes?.[props.schema.ui?.optionsAttribute] || (name === "mode" ? props.entity.attributes?.hvac_modes : undefined) || [];
}
function submit() {
  const payload = {};
  for (const [name, definition] of fields.value) {
    const value = values[name];
    if (definition.type === "boolean") payload[name] = Boolean(value);
    else if (value !== "" && value != null) payload[name] = definition.type === "number" ? Number(value) : value;
  }
  emit("call", props.method, payload);
}
</script>

<template>
  <form class="action-form" @submit.prevent="submit">
    <strong>{{ actionLabel() }}</strong>
    <div class="fields">
      <label v-for="([name, definition]) in fields" :key="name" class="field" :class="{ checkbox: definition.type === 'boolean' }">
        <template v-if="definition.type === 'boolean'">
          <input v-model="values[name]" :name="name" type="checkbox" />{{ fieldLabel(name) }}
        </template>
        <template v-else>
          {{ fieldLabel(name) }}
          <select v-if="optionsFor(name, definition).length" v-model="values[name]" :name="name">
            <option v-for="option in optionsFor(name, definition)" :key="option" :value="option">{{ option }}</option>
          </select>
          <input v-else v-model="values[name]" :name="name" :type="definition.secret ? 'password' : ({ number: 'number', date: 'date', time: 'time', datetime: 'datetime-local' }[definition.type] || 'text')" :min="definition.min" :max="definition.max" />
        </template>
      </label>
    </div>
    <button class="action" :class="schema.ui?.dangerous ? 'danger' : 'primary'" type="submit" :disabled="busy">{{ actionLabel() }}</button>
  </form>
</template>
