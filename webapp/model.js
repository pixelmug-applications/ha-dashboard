export const VIEWS = [
  { id: "device", label: "设备" },
  { id: "floor", label: "楼层" },
  { id: "area", label: "区域" },
  { id: "label", label: "标签" },
];

export function buildGroups(snapshot, view, query = "") {
  const entities = visibleEntities(snapshot.entities || [], query);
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

  const groups = [...byId.values()].filter((group) => !query.trim() || group.entities.length > 0);
  for (const group of groups) group.entities.sort(compareEntities);
  return groups.sort(compareNames);
}

export function entityCatalog(snapshot, entity) {
  return snapshot.catalog?.[entity.domain] || { domain: entity.domain, ui: { component: "generic" }, actions: {} };
}

export function availableAction(snapshot, entity, method) {
  const schema = entityCatalog(snapshot, entity).actions?.[method];
  if (!schema) return undefined;
  return entity.actionAvailability?.[method]?.available === true || entity.availableActions?.includes(method)
    ? schema
    : undefined;
}

export function quickActions(snapshot, entity) {
  const available = (method) => availableAction(snapshot, entity, method);
  const state = entity.state;
  const candidates = {
    light: [state === "on" ? "turnOff" : "turnOn", "setBrightness"],
    switch: [state === "on" ? "turnOff" : "turnOn"],
    input_boolean: [state === "on" ? "turnOff" : "turnOn"],
    fan: [state === "on" ? "turnOff" : "turnOn", "setPercentage"],
    climate: [state === "off" ? "turnOn" : "turnOff", "setTemperature"],
    cover: ["open", "close"],
    valve: ["open", "close"],
    lock: [state === "locked" ? "unlock" : "lock"],
    media_player: [state === "playing" ? "pause" : "play"],
    automation: [state === "on" ? "turnOff" : "turnOn", "trigger"],
    scene: ["activate"], script: ["run"], button: ["press"], input_button: ["press"],
    vacuum: [state === "cleaning" ? "returnToBase" : "start"],
    lawn_mower: [state === "mowing" ? "dock" : "startMowing"],
  }[entity.domain] || [];
  return candidates.filter(available).slice(0, 2).map((method) => ({ method, schema: available(method) }));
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
  const a = entity.attributes || {};
  const unit = a.unit_of_measurement || "";
  if (entity.domain === "light" && entity.state === "on" && a.brightness != null) return `${Math.round(Number(a.brightness) / 255 * 100)}%`;
  if (entity.domain === "climate" && a.current_temperature != null) return `${a.current_temperature}${a.temperature_unit || "°"}`;
  if (entity.domain === "cover" && a.current_position != null) return `${a.current_position}%`;
  if (entity.domain === "fan" && a.percentage != null) return `${a.percentage}%`;
  if (entity.domain === "media_player" && a.media_title) return a.media_title;
  return tr(entity.state) || `${entity.state ?? tr("unknown")}${unit}`;
}

export function isActive(entity) {
  return !["off", "closed", "locked", "idle", "standby", "unavailable", "unknown", null, undefined].includes(entity.state);
}

export function actionLabel(method) {
  return ({ turnOn: "开启", turnOff: "关闭", toggle: "切换", setBrightness: "亮度", setColor: "颜色", setColorTemperature: "色温", setTemperature: "温度", setHvacMode: "模式", open: "打开", close: "关闭", stop: "停止", setPosition: "位置", setTiltPosition: "倾斜", setPercentage: "风速", oscillate: "摇头", lock: "上锁", unlock: "解锁", play: "播放", pause: "暂停", setVolume: "音量", activate: "启用场景", run: "运行", press: "按下", trigger: "触发", setValue: "设置", selectOption: "选择", increment: "增加", decrement: "减少", reset: "重置", start: "启动", cancel: "取消", finish: "完成", change: "调整", returnToBase: "回充", locate: "定位", cleanSpot: "局部清扫", startMowing: "开始割草", dock: "回桩", setHumidity: "湿度", setMode: "模式", setOperationMode: "模式", disarm: "撤防", armHome: "在家布防", armAway: "离家布防", armNight: "夜间布防", install: "安装更新", skip: "跳过", clearSkippedVersion: "清除跳过" })[method] || humanize(method);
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

function visibleEntities(entities, query) {
  const needle = query.trim().toLocaleLowerCase();
  return entities.filter((entity) => !entity.registry?.hidden_by && (!needle || `${entity.name} ${entity.entityId} ${entity.state}`.toLocaleLowerCase().includes(needle)));
}

function groupDefinitions(registries, view) {
  const source = ({ device: registries.devices, floor: registries.floors, area: registries.areas, label: registries.labels })[view] || [];
  const key = `${view}_id`;
  return (source || []).map((item) => ({ id: item[key] || item.id, name: item.name_by_user || item.name || item[key], icon: item.icon, meta: item }));
}

function membershipIds(entity, view) {
  if (view === "label") return entity.labelIds || [];
  const value = ({ device: entity.deviceId, floor: entity.floorId, area: entity.areaId })[view];
  return value ? [value] : [];
}

function compareEntities(a, b) { return compareNames({ name: a.name || a.entityId }, { name: b.name || b.entityId }); }
function compareNames(a, b) { return String(a.name).localeCompare(String(b.name), "zh-CN"); }
function humanize(value) { return String(value).replace(/([a-z])([A-Z])/g, "$1 $2").replaceAll("_", " "); }
