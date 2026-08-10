import { inject, ref } from "vue";

export const messages = {
  "zh-CN": {
    app: { fallbackHome: "我的家", eyebrow: "HOME ASSISTANT" },
    connection: { pending: "连接中", syncing: "同步中", online: "实时", offline: "已断开", failed: "连接失败" },
    view: { device: "设备", floor: "楼层", area: "区域", label: "标签", aria: "浏览方式" },
    browse: { search: "搜索实体", entities: "{count} 个实体", emptyTitle: "这里还没有分组", emptyBody: "可在 Home Assistant 中设置设备、楼层、区域或标签。", noEntities: "暂无实体" },
    detail: { close: "关闭", controls: "控制", history: "历史", info: "信息", entityInfo: "实体信息", current: "当前状态", justNow: "刚刚更新", minutesAgo: "{count} 分钟前更新", hoursAgo: "{count} 小时前更新", daysAgo: "{count} 天前更新" },
    history: { last24Hours: "最近 24 小时", loading: "正在加载历史记录…", empty: "没有历史记录", failed: "无法加载历史记录", minimum: "最低", maximum: "最高", latest: "最新" },
    state: { on: "开启", off: "关闭", open: "打开", closed: "关闭", locked: "已锁", unlocked: "未锁", home: "在家", not_home: "离家", idle: "空闲", playing: "播放中", paused: "已暂停", unavailable: "不可用", unknown: "未知" },
    message: { sending: "正在执行…", sent: "{action}已发送", unsupported: "当前实体不支持此操作", loadFailed: "无法打开家庭面板" },
    action: { turnOn: "开启", turnOff: "关闭", toggle: "切换", setBrightness: "亮度", setColor: "颜色", setColorTemperature: "色温", setTemperature: "温度", setHvacMode: "模式", open: "打开", close: "关闭", stop: "停止", setPosition: "位置", openTilt: "打开倾斜", closeTilt: "关闭倾斜", stopTilt: "停止倾斜", setTiltPosition: "倾斜位置", setPercentage: "风速", oscillate: "摇头", lock: "上锁", unlock: "解锁", play: "播放", pause: "暂停", setVolume: "音量", playMedia: "播放媒体", activate: "启用场景", run: "运行", press: "按下", trigger: "触发", setValue: "设置", selectOption: "选择", setDateTime: "设置日期时间", increment: "增加", decrement: "减少", reset: "重置", start: "启动", cancel: "取消", finish: "完成", change: "调整", returnToBase: "回充", locate: "定位", cleanSpot: "局部清扫", startMowing: "开始割草", dock: "回桩", setHumidity: "湿度", setMode: "模式", setOperationMode: "模式", disarm: "撤防", armHome: "在家布防", armAway: "离家布防", armNight: "夜间布防", install: "安装更新", skip: "跳过", clearSkippedVersion: "清除跳过", sendCommand: "发送命令", enableMotionDetection: "启用移动侦测", disableMotionDetection: "停用移动侦测", snapshot: "拍摄快照", record: "录像", playStream: "播放视频流", getForecast: "获取预报", getEvents: "获取事件", createEvent: "新建事件", deleteEvent: "删除事件", getItems: "获取项目", addItem: "添加项目", updateItem: "更新项目", removeItem: "删除项目" },
    domain: { light: "灯光", switch: "开关", sensor: "传感器", binary_sensor: "二元传感器", climate: "温控", cover: "窗帘", lock: "门锁", fan: "风扇", media_player: "媒体播放器", camera: "摄像头", person: "人员", device_tracker: "设备追踪", automation: "自动化", scene: "场景", script: "脚本", vacuum: "扫地机器人", weather: "天气", update: "更新", alarm_control_panel: "安防面板", button: "按钮", input_button: "输入按钮", number: "数值", input_number: "输入数值", select: "选择器", input_select: "输入选择器", humidifier: "加湿器", water_heater: "热水器", valve: "阀门", lawn_mower: "割草机", timer: "计时器", counter: "计数器", calendar: "日历", todo: "待办事项" },
    field: { state: "状态", percent: "百分比", brightness: "亮度", transition: "过渡时间", rgb_color: "RGB 颜色", kelvin: "开尔文", temperature: "温度", target_temp_high: "最高温度", target_temp_low: "最低温度", mode: "模式", hvac_mode: "空调模式", position: "位置", percentage: "百分比", oscillating: "摇头", level: "音量", option: "选项", value: "数值", duration: "时长", code: "密码", backup: "创建备份", skip_condition: "跳过条件", color: "颜色", targetTemperature: "目标温度", targetHumidity: "目标湿度", volume: "音量", speed: "风速" },
  },
  "en-US": {
    app: { fallbackHome: "My home", eyebrow: "HOME ASSISTANT" },
    connection: { pending: "Connecting", syncing: "Syncing", online: "Live", offline: "Offline", failed: "Connection failed" },
    view: { device: "Devices", floor: "Floors", area: "Areas", label: "Labels", aria: "Browse by" },
    browse: { search: "Search entities", entities: "{count} entities", emptyTitle: "No groups yet", emptyBody: "Create devices, floors, areas, or labels in Home Assistant.", noEntities: "No entities" },
    detail: { close: "Close", controls: "Controls", history: "History", info: "Info", entityInfo: "Entity information", current: "Current state", justNow: "Updated just now", minutesAgo: "Updated {count} minutes ago", hoursAgo: "Updated {count} hours ago", daysAgo: "Updated {count} days ago" },
    history: { last24Hours: "Last 24 hours", loading: "Loading history…", empty: "No history available", failed: "Could not load history", minimum: "Minimum", maximum: "Maximum", latest: "Latest" },
    state: { on: "On", off: "Off", open: "Open", closed: "Closed", locked: "Locked", unlocked: "Unlocked", home: "Home", not_home: "Away", idle: "Idle", playing: "Playing", paused: "Paused", unavailable: "Unavailable", unknown: "Unknown" },
    message: { sending: "Sending…", sent: "{action} sent", unsupported: "This entity does not support that action", loadFailed: "Could not open the home dashboard" },
    action: { turnOn: "Turn on", turnOff: "Turn off", toggle: "Toggle", setBrightness: "Brightness", setColor: "Color", setColorTemperature: "Color temperature", setTemperature: "Temperature", setHvacMode: "HVAC mode", open: "Open", close: "Close", stop: "Stop", setPosition: "Position", openTilt: "Open tilt", closeTilt: "Close tilt", stopTilt: "Stop tilt", setTiltPosition: "Tilt position", setPercentage: "Speed", oscillate: "Oscillate", lock: "Lock", unlock: "Unlock", play: "Play", pause: "Pause", setVolume: "Volume", playMedia: "Play media", activate: "Activate", run: "Run", press: "Press", trigger: "Trigger", setValue: "Set value", selectOption: "Select", setDateTime: "Set date and time", increment: "Increment", decrement: "Decrement", reset: "Reset", start: "Start", cancel: "Cancel", finish: "Finish", change: "Change", returnToBase: "Return to base", locate: "Locate", cleanSpot: "Clean spot", startMowing: "Start mowing", dock: "Dock", setHumidity: "Humidity", setMode: "Mode", setOperationMode: "Operation mode", disarm: "Disarm", armHome: "Arm home", armAway: "Arm away", armNight: "Arm night", install: "Install update", skip: "Skip", clearSkippedVersion: "Clear skipped version", sendCommand: "Send command", enableMotionDetection: "Enable motion detection", disableMotionDetection: "Disable motion detection", snapshot: "Take snapshot", record: "Record", playStream: "Play stream", getForecast: "Get forecast", getEvents: "Get events", createEvent: "Create event", deleteEvent: "Delete event", getItems: "Get items", addItem: "Add item", updateItem: "Update item", removeItem: "Remove item" },
    domain: { light: "Light", switch: "Switch", sensor: "Sensor", binary_sensor: "Binary sensor", climate: "Climate", cover: "Cover", lock: "Lock", fan: "Fan", media_player: "Media player", camera: "Camera", person: "Person", device_tracker: "Device tracker", automation: "Automation", scene: "Scene", script: "Script", vacuum: "Vacuum", weather: "Weather", update: "Update", alarm_control_panel: "Alarm panel", button: "Button", input_button: "Input button", number: "Number", input_number: "Input number", select: "Select", input_select: "Input select", humidifier: "Humidifier", water_heater: "Water heater", valve: "Valve", lawn_mower: "Lawn mower", timer: "Timer", counter: "Counter", calendar: "Calendar", todo: "To-do list" },
    field: { state: "State", percent: "Percent", brightness: "Brightness", transition: "Transition", rgb_color: "RGB color", kelvin: "Kelvin", temperature: "Temperature", target_temp_high: "Maximum temperature", target_temp_low: "Minimum temperature", mode: "Mode", hvac_mode: "HVAC mode", position: "Position", percentage: "Percentage", oscillating: "Oscillating", level: "Volume", option: "Option", value: "Value", duration: "Duration", code: "Code", backup: "Create backup", skip_condition: "Skip condition", color: "Color", targetTemperature: "Target temperature", targetHumidity: "Target humidity", volume: "Volume", speed: "Speed" },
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
const te = (path) => resolve(path, locale.value) != null || resolve(path, "en-US") != null;
const api = { locale, t, te };

export const i18n = {
  install(app) {
    app.provide(I18N_KEY, api);
    app.config.globalProperties.$t = t;
  },
};
export function useI18n() { return inject(I18N_KEY, api); }
