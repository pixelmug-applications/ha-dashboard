export const VIEWS = [
  { id: "device", label: "设备" },
  { id: "area", label: "区域" },
  { id: "label", label: "标签" },
  { id: "pixelmug", label: "Mini dashboard on PixelMug" },
];

export const HIDDEN_SYSTEM_PLATFORMS = new Set(["backup", "hassio"]);
export const VISIBLE_DIAGNOSTIC_DOMAINS = new Set(["device_tracker"]);
export const HELPER_DOMAINS = new Set(["counter", "input_boolean", "input_button", "input_datetime", "input_number", "input_select", "input_text", "schedule", "timer"]);
const HELPER_GROUP_ID = "__helpers__";

export function buildGroups(snapshot, view, query = "") {
  const entities = visibleEntities(snapshot, query);
  const registries = snapshot.registries || {};
  const definitions = groupDefinitions(registries, view);
  const byId = new Map(definitions.map((group) => [group.id, { ...group, entities: [] }]));

  for (const entity of entities) {
    const ids = membershipIds(entity, view);
    for (const id of ids) {
      const group = byId.get(id);
      if (!group) continue;
      group.entities.push(entity);
    }
  }

  const groups = [...byId.values()].filter((group) => {
    if (view === "device" && group.entities.length === 0) return false;
    return !query.trim() || group.entities.length > 0;
  });
  for (const group of groups) group.entities.sort(compareEntities);
  return groups.sort(compareNames);
}

export function buildAreaSections(snapshot, query = "", otherName = "Other areas") {
  const registries = snapshot.registries || {};
  const areas = buildGroups(snapshot, "area", query);
  const sections = (registries.floors || [])
    .map((floor) => ({
      id: floor.floor_id || floor.id,
      name: floor.name || floor.floor_id,
      icon: floor.icon,
      level: floor.level,
      areas: [],
    }))
    .sort(compareFloors);
  const byFloor = new Map(sections.map((section) => [section.id, section]));
  const other = { id: "__other_areas__", name: otherName, icon: "mdi:home-question", areas: [] };

  for (const area of areas) {
    const floorId = area.meta?.floor_id;
    (byFloor.get(floorId) || other).areas.push(area);
  }
  for (const section of sections) section.areas.sort(compareNames);
  other.areas.sort(compareNames);

  const result = sections.filter((section) => section.areas.length);
  if (other.areas.length) result.push(other);
  return result;
}

export function entityCatalog(snapshot, entity) {
  return snapshot.contracts?.[entity.domain] || { domain: entity.domain, presentation: { component: "generic" }, actions: {} };
}

export function entityFeatures(snapshot, entity, surface) {
  const runtime = entity?.[`${surface}Features`] || entity?.features?.[surface];
  const definitions = Array.isArray(runtime) ? runtime : entityCatalog(snapshot, entity).features?.[surface];
  return (definitions || [])
    .map((feature) => typeof feature === "string" ? { type: feature, capability: feature } : feature)
    .filter((feature) => feature?.available !== false);
}

export function entityCapability(entity, name) {
  const capability = entity?.capabilities?.[name];
  return capability?.supported === false ? undefined : capability;
}

export function hasEntityFeature(snapshot, entity, surface, type) {
  return entityFeatures(snapshot, entity, surface).some((feature) => feature.type === type);
}

export function featureActions(snapshot, entity, feature) {
  const descriptor = typeof feature === "string" ? { type: feature, capability: feature } : feature;
  const explicit = descriptor?.actions || [];
  const capability = descriptor?.capability || descriptor?.type;
  const contractActions = entityCatalog(snapshot, entity).actions || {};
  const methods = explicit.length
    ? explicit
    : Object.entries(contractActions)
      .filter(([, schema]) => (schema.requires || []).includes(capability))
      .map(([method]) => method);
  return methods.filter((method) => availableAction(snapshot, entity, method));
}

export function availableAction(snapshot, entity, method) {
  const schema = entityCatalog(snapshot, entity).actions?.[method];
  if (!schema) return undefined;
  return entity.actionAvailability?.[method]?.available === true || entity.availableActions?.includes(method)
    ? schema
    : undefined;
}

export function quickActions(snapshot, entity) {
  const candidates = entityFeatures(snapshot, entity, "card")
    .flatMap((feature) => featureActions(snapshot, entity, feature));
  const power = entityPowerAction(snapshot, entity);
  const ordered = power ? [power, ...candidates] : candidates;
  return [...new Set(ordered)].slice(0, 2)
    .map((method) => ({ method, schema: availableAction(snapshot, entity, method) }));
}

export function entityPowerAction(snapshot, entity) {
  if (!entity?.available) return undefined;
  const preferred = isActive(entity) ? "turnOff" : "turnOn";
  if (availableAction(snapshot, entity, preferred)) return preferred;
  return availableAction(snapshot, entity, "toggle") ? "toggle" : undefined;
}

export function stateDisplay(entity, translate) {
  const tr = (state) => translate?.(`state.${state}`) || ({ on: "开启", off: "关闭", open: "打开", closed: "关闭", locked: "已锁", unlocked: "未锁", home: "在家", not_home: "离家", idle: "空闲", playing: "播放中", paused: "已暂停", unavailable: "不可用", unknown: "未知" })[state];
  if (!entity.available) return tr("unavailable");
  const capabilities = entity.capabilities || {};
  const measurement = supported(capabilities.measurement);
  if (measurement) return `${measurement.value ?? entity.state}${measurement.unit || ""}`;
  const brightness = supported(capabilities.brightness);
  if (brightness && entity.state === "on" && brightness.value != null) return `${brightness.value}%`;
  const targetTemperature = supported(capabilities.targetTemperature);
  if (targetTemperature?.current != null) return `${targetTemperature.current}${targetTemperature.unit || entity.attributes?.temperature_unit || "°"}`;
  const position = supported(capabilities.position);
  if (position?.value != null) return `${position.value}%`;
  const percentage = supported(capabilities.percentage);
  if (percentage?.value != null) return `${percentage.value}%`;
  const media = supported(capabilities.media);
  if (media?.title) return media.title;
  const weather = supported(capabilities.weather);
  if (weather?.temperature != null) return `${weather.temperature}${weather.temperatureUnit || "°"}`;
  const state = supported(capabilities.state);
  const value = state?.value ?? entity.state;
  return tr(value) || `${value ?? tr("unknown")}${state?.unit || entity.attributes?.unit_of_measurement || ""}`;
}

export function isActive(entity) {
  return !["off", "closed", "locked", "idle", "standby", "unavailable", "unknown", null, undefined].includes(entity.state);
}

export function actionLabel(method) {
  return ({ turnOn: "开启", turnOff: "关闭", toggle: "切换", setBrightness: "亮度", setColor: "颜色", setColorTemperature: "色温", setTemperature: "温度", setHvacMode: "模式", open: "打开", close: "关闭", stop: "停止", setPosition: "位置", setTiltPosition: "倾斜", setPercentage: "风速", oscillate: "摇头", lock: "上锁", unlock: "解锁", play: "播放", pause: "暂停", setVolume: "音量", activate: "启用场景", run: "运行", press: "按下", trigger: "触发", setValue: "设置", selectOption: "选择", increment: "增加", decrement: "减少", reset: "重置", start: "启动", cancel: "取消", finish: "完成", change: "调整", returnToBase: "回充", locate: "定位", cleanSpot: "局部清扫", startMowing: "开始割草", dock: "回桩", setHumidity: "湿度", setMode: "模式", setOperationMode: "模式", disarm: "撤防", armHome: "在家布防", armAway: "离家布防", armNight: "夜间布防" })[method] || humanize(method);
}

export function actionInitialParams(entity, method, schema) {
  const a = entity.attributes || {};
  const values = {};
  for (const [name, definition] of Object.entries(schema?.params || {})) {
    if (method === "setBrightness" && name === "percent") values[name] = Math.round((Number(a.brightness) || 128) / 255 * 100);
    else if (method === "setColorTemperature" && name === "kelvin") values[name] = a.color_temp_kelvin || 4000;
    else if (method === "setTemperature" && name === "temperature") values[name] = a.temperature ?? a.target_temp_high ?? 22;
    else if (method === "setPercentage" && name === "percentage") values[name] = a.percentage ?? 50;
    else if (method === "setPosition" && name === "position") values[name] = a.current_position ?? 50;
    else if (method === "setVolume" && name === "level") values[name] = a.volume_level ?? 0.5;
    else if (method === "setHumidity" && name === "humidity") values[name] = a.humidity ?? 50;
    else if (method === "selectOption" && name === "option") values[name] = entity.state;
    else if (definition.type === "boolean") values[name] = false;
  }
  return values;
}

export function isDashboardEntityVisible(snapshot, entity, registryByEntityId) {
  const registry = entity.registry || registryByEntityId?.get(entity.entityId) ||
    (snapshot.registries?.entities || []).find((item) => item.entity_id === entity.entityId);
  if (registry?.hidden_by) return false;
  if (HIDDEN_SYSTEM_PLATFORMS.has(registry?.platform)) return false;
  if (registry?.entity_category === "diagnostic" && !VISIBLE_DIAGNOSTIC_DOMAINS.has(entity.domain)) return false;
  return true;
}

function visibleEntities(snapshot, query) {
  const needle = query.trim().toLocaleLowerCase();
  const registryByEntityId = new Map((snapshot.registries?.entities || [])
    .map((item) => [item.entity_id, item]));
  return (snapshot.entities || []).filter((entity) =>
    isDashboardEntityVisible(snapshot, entity, registryByEntityId) &&
    (!needle || `${entity.name} ${entity.entityId} ${entity.state}`.toLocaleLowerCase().includes(needle))
  );
}

function groupDefinitions(registries, view) {
  const source = ({ device: registries.devices, floor: registries.floors, area: registries.areas, label: registries.labels })[view] || [];
  const key = `${view}_id`;
  const groups = (source || []).map((item) => ({ id: item[key] || item.id, name: item.name_by_user || item.name || item[key], icon: item.icon, meta: item }));
  if (view === "device") groups.push({ id: HELPER_GROUP_ID, name: "Helpers", icon: "mdi:tune-variant", meta: { virtual: true } });
  return groups;
}

function membershipIds(entity, view) {
  if (view === "label") return entity.labelIds || [];
  if (view === "device" && !entity.deviceId && HELPER_DOMAINS.has(entity.domain)) return [HELPER_GROUP_ID];
  const value = ({ device: entity.deviceId, floor: entity.floorId, area: entity.areaId })[view];
  return value ? [value] : [];
}

function compareEntities(a, b) { return compareNames({ name: a.name || a.entityId }, { name: b.name || b.entityId }); }
function compareNames(a, b) { return String(a.name).localeCompare(String(b.name), "zh-CN"); }
function compareFloors(a, b) {
  const aLevel = Number(a.level);
  const bLevel = Number(b.level);
  if (Number.isFinite(aLevel) && Number.isFinite(bLevel) && aLevel !== bLevel) return aLevel - bLevel;
  return compareNames(a, b);
}
function humanize(value) { return String(value).replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " "); }
function supported(capability) { return capability?.supported === false ? undefined : capability; }
