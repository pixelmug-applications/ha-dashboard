import { inject, ref } from "vue";

export const messages = {
  "zh-CN": {
    domain: { alarm_control_panel: "安防面板", alert: "警报", binary_sensor: "二元传感器", climate: "温控设备",
      counter: "计数器", cover: "窗帘与遮盖设备", fan: "风扇", humidifier: "加湿器",
      input_boolean: "布尔助手", input_number: "数值助手", input_select: "下拉选项助手", lawn_mower: "割草机",
      light: "灯", lock: "门锁", media_player: "媒体播放器", number: "数值", person: "人员", select: "选项",
      sensor: "传感器", switch: "开关", vacuum: "扫地机器人", valve: "阀门", water_heater: "热水器", weather: "天气" },
    pixelMug: { synced: "已同步到设备" },
    launch: { title: "启动杯端看板", back: "返回家庭", idle: "正在打开 HA Dashboard…", finding: "正在查找已绑定的 PixelMug…",
      requesting: "正在向 PixelMug 发送启动请求…", preparing: "正在安装杯端应用…", switching: "正在切换到杯端看板…", failed: "启动失败" },
    settings: {
      title: "杯子设置", board: "看板设置", notifications: "提醒设置", retry: "重试",
      switchHome: "切换家庭", external: "中继连接", lan: "局域网连接", haOffline: "Home Assistant 尚未连接，请稍后重试。",
      carousel: "展示方式", auto: "自动轮播", manual: "手动切换", interval: "轮播间隔",
      autoHint: "自动轮播已选实体的状态和属性。",
      manualHint: "轻触 PixelMug 屏幕底部的触摸区，切换到下一个实体。",
      entityDomain: "实体类型", allDomains: "所有类型",
      loadingConfig: "正在读取配置…", saveConfig: "保存配置", savingConfig: "正在保存…",
      unsavedConfig: "配置已修改，保存后生效。", pendingConfig: "已保存，等待杯子同步。",
      displayContent: "杯上显示的实体", displayContentHint: "选择要在 PixelMug 上显示的实体。", noEntities: "没有符合条件的实体。",
      filter: { title: "筛选", all: "所有实体", type: "按类型…", selected: "仅已选（{count}）", id: "按实体 ID…",
        idField: "实体 ID", idPlaceholder: "例如 sensor.temperature", oneResult: "{count} 个实体", results: "{count} 个实体" },
      previousEntities: "以前选中的实体",
      shortName: "杯上名称", shortNameHint: "最多 {count} 个英文字母、数字或连字符",
      sound: "提醒音效", soundVolume: "提醒音量",
      notificationHint: "这里只显示带有 PixelMug 标签的自动化。若缺少某条，请在 Home Assistant 中检查它的标签。",
      reminderSelection: { title: "批量选择提醒", all: "全选", none: "全不选", invert: "反选" },
      notificationAutomations: "提醒自动化",
      noNotificationAutomations: "当前家庭没有符合条件的自动化。",
      bindNotificationDevice: "先在冒泡会话中绑定 PixelMug。",
      notificationDevice: "「{name}」的接收设备", selectNotificationDevice: "选择杯子",
    },
  },
  "en-US": {
    domain: { alarm_control_panel: "Alarm control panel", alert: "Alert", binary_sensor: "Binary sensor", climate: "Climate",
      counter: "Counter", cover: "Cover", fan: "Fan", humidifier: "Humidifier",
      input_boolean: "Toggle helper", input_number: "Number helper", input_select: "Dropdown helper", lawn_mower: "Lawn mower",
      light: "Light", lock: "Lock", media_player: "Media player", number: "Number", person: "Person", select: "Select",
      sensor: "Sensor", switch: "Switch", vacuum: "Vacuum", valve: "Valve", water_heater: "Water heater", weather: "Weather" },
    pixelMug: { synced: "Synced to device" },
    launch: { title: "Launch dashboard", back: "Back to homes", idle: "Opening HA Dashboard…", finding: "Finding your bound PixelMug…",
      requesting: "Sending the launch request to PixelMug…", preparing: "Installing the PixelMug app…", switching: "Opening the app on PixelMug…", failed: "Couldn’t start the dashboard" },
    settings: {
      title: "PixelMug settings", board: "State board", notifications: "Reminders", retry: "Retry",
      switchHome: "Switch home", external: "Relay connection", lan: "Local connection", haOffline: "Home Assistant is offline. Try again shortly.",
      carousel: "Display mode", auto: "Automatic", manual: "Manual", interval: "Carousel interval",
      autoHint: "Automatically cycle through the states and attributes of your selected entities.",
      manualHint: "Tap the touch area below the PixelMug display to switch to the next entity.",
      entityDomain: "Entity type", allDomains: "All types",
      loadingConfig: "Loading configuration…", saveConfig: "Save configuration", savingConfig: "Saving…",
      unsavedConfig: "You have unsaved changes.", pendingConfig: "Saved. Waiting for PixelMug to sync.",
      displayContent: "Entities to display", displayContentHint: "Choose which entities to show on your PixelMug.", noEntities: "No matching entities.",
      filter: { title: "Filter", all: "All entities", type: "By type…", selected: "Selected only ({count})", id: "By entity ID…",
        idField: "Entity ID", idPlaceholder: "e.g. sensor.temperature", oneResult: "{count} entity", results: "{count} entities" },
      previousEntities: "Previously selected entities",
      shortName: "Name on mug", shortNameHint: "Up to {count} letters, digits or hyphens",
      sound: "Reminder sound", soundVolume: "Sound volume",
      notificationHint: "Only automations with the PixelMug label appear here. If an automation is missing, check its labels in Home Assistant.",
      reminderSelection: { title: "Bulk reminder selection", all: "Select all", none: "Deselect all", invert: "Invert selection" },
      notificationAutomations: "Reminder automations",
      noNotificationAutomations: "No matching automations in this home.",
      bindNotificationDevice: "Bind a PixelMug in this Bubble chat first.",
      notificationDevice: "Receiving mug for {name}", selectNotificationDevice: "Select a mug",
    },
  },
};

export function detectLocale() {
  return globalThis.JeeWeb?.Language === "zh-CN" ? "zh-CN" : "en-US";
}
const detected = detectLocale();

function resolve(path, language) {
  return path.split(".").reduce((value, key) => value?.[key], messages[language]);
}

export function translate(path, language, values = {}, fallback) {
  const template = resolve(path, language) ?? resolve(path, "en-US") ?? fallback ?? path;
  return String(template).replace(/\{(\w+)\}/g, (_, key) => values[key] ?? `{${key}}`);
}

const I18N_KEY = Symbol("ha-dashboard-i18n");
const locale = ref(detected);
const t = (path, values = {}, fallback) => {
  if (typeof values === "string") { fallback = values; values = {}; }
  return translate(path, locale.value, values, fallback);
};
const api = { locale, t };

export const i18n = {
  install(app) {
    app.provide(I18N_KEY, api);
  },
};
export function useI18n() { return inject(I18N_KEY, api); }
