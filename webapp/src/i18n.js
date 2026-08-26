import { inject, ref } from "vue";

export const messages = {
  "zh-CN": {
    app: { fallbackHome: "我的家", eyebrow: "HOME ASSISTANT" },
    connection: { pending: "连接中", syncing: "同步中", online: "实时", offline: "已断开", failed: "连接失败" },
    view: { device: "设备", floor: "楼层", area: "区域", label: "标签", pixelmug: "PixelMug 迷你仪表盘", aria: "浏览方式" },
    browse: { search: "搜索实体", entities: "{count} 个实体", emptyTitle: "这里还没有分组", emptyBody: "可在 Home Assistant 中设置设备、区域或标签。", noEntities: "暂无实体", noAreas: "暂无区域", otherAreas: "其他区域" },
    detail: { close: "关闭", controls: "控制", history: "历史", info: "信息", entityInfo: "实体信息", current: "当前状态", justNow: "刚刚更新", minutesAgo: "{count} 分钟前更新", hoursAgo: "{count} 小时前更新", daysAgo: "{count} 天前更新" },
    history: { last24Hours: "最近 24 小时", loading: "正在加载历史记录…", empty: "没有历史记录", failed: "无法加载历史记录", minimum: "最低", maximum: "最高", latest: "最新" },
    state: { on: "开启", off: "关闭", open: "打开", opening: "正在打开", closing: "正在关闭", closed: "关闭", locked: "已锁", unlocked: "未锁", home: "在家", not_home: "离家", idle: "空闲", cleaning: "清扫中", returning: "正在回充", playing: "播放中", mowing: "割草中", paused: "已暂停", docked: "已回桩", error: "故障", unavailable: "不可用", unknown: "未知" },
    message: { sending: "正在执行…", sent: "{action}已发送", unsupported: "当前实体不支持此操作", loadFailed: "无法打开家庭面板", incompatible: "不支持 HA Entity Contract 协议版本 {version}" },
    action: { turnOn: "开启", turnOff: "关闭", toggle: "切换", setBrightness: "亮度", setColor: "颜色", setColorTemperature: "色温", setTemperature: "温度", setHvacMode: "模式", open: "打开", close: "关闭", stop: "停止", setPosition: "位置", openTilt: "打开倾斜", closeTilt: "关闭倾斜", stopTilt: "停止倾斜", setTiltPosition: "倾斜位置", setPercentage: "风速", oscillate: "摇头", lock: "上锁", unlock: "解锁", play: "播放", pause: "暂停", setVolume: "音量", playMedia: "播放媒体", activate: "启用场景", run: "运行", press: "按下", trigger: "触发", setValue: "设置", selectOption: "选择", setDateTime: "设置日期时间", increment: "增加", decrement: "减少", reset: "重置", start: "启动", cancel: "取消", finish: "完成", change: "调整", returnToBase: "回充", locate: "定位", cleanSpot: "局部清扫", startMowing: "开始割草", dock: "回桩", setHumidity: "湿度", setMode: "模式", setOperationMode: "模式", disarm: "撤防", armHome: "在家布防", armAway: "离家布防", armNight: "夜间布防", sendCommand: "发送命令", getForecast: "获取预报", getItems: "获取项目", addItem: "添加项目", updateItem: "更新项目", removeItem: "删除项目" },
    domain: { light: "灯光", switch: "开关", sensor: "传感器", binary_sensor: "二元传感器", climate: "温控", cover: "窗帘", lock: "门锁", fan: "风扇", media_player: "媒体播放器", camera: "摄像头", person: "人员", device_tracker: "设备追踪", automation: "自动化", scene: "场景", script: "脚本", vacuum: "扫地机器人", weather: "天气", alarm_control_panel: "安防面板", button: "按钮", input_button: "输入按钮", number: "数值", input_number: "输入数值", select: "选择器", input_select: "输入选择器", humidifier: "加湿器", water_heater: "热水器", valve: "阀门", lawn_mower: "割草机", timer: "计时器", counter: "计数器", calendar: "日历", todo: "待办事项" },
    field: { state: "状态", percent: "百分比", brightness: "亮度", transition: "过渡时间", rgb_color: "RGB 颜色", kelvin: "开尔文", temperature: "温度", target_temp_high: "最高温度", target_temp_low: "最低温度", mode: "模式", hvac_mode: "空调模式", position: "位置", percentage: "百分比", oscillating: "摇头", level: "音量", option: "选项", value: "数值", duration: "时长", code: "密码", backup: "创建备份", skip_condition: "跳过条件", color: "颜色", targetTemperature: "目标温度", targetHumidity: "目标湿度", volume: "音量", speed: "风速" },
  },
  "en-US": {
    app: { fallbackHome: "My home", eyebrow: "HOME ASSISTANT" },
    connection: { pending: "Connecting", syncing: "Syncing", online: "Live", offline: "Offline", failed: "Connection failed" },
    view: { device: "Devices", floor: "Floors", area: "Areas", label: "Labels", pixelmug: "Mini dashboard on PixelMug", aria: "Browse by" },
    browse: { search: "Search entities", entities: "{count} entities", emptyTitle: "No groups yet", emptyBody: "Create devices, areas, or labels in Home Assistant.", noEntities: "No entities", noAreas: "No areas", otherAreas: "Other areas" },
    detail: { close: "Close", controls: "Controls", history: "History", info: "Info", entityInfo: "Entity information", current: "Current state", justNow: "Updated just now", minutesAgo: "Updated {count} minutes ago", hoursAgo: "Updated {count} hours ago", daysAgo: "Updated {count} days ago" },
    history: { last24Hours: "Last 24 hours", loading: "Loading history…", empty: "No history available", failed: "Could not load history", minimum: "Minimum", maximum: "Maximum", latest: "Latest" },
    state: { on: "On", off: "Off", open: "Open", opening: "Opening", closing: "Closing", closed: "Closed", locked: "Locked", unlocked: "Unlocked", home: "Home", not_home: "Away", idle: "Idle", cleaning: "Cleaning", returning: "Returning to dock", playing: "Playing", mowing: "Mowing", paused: "Paused", docked: "Docked", error: "Error", unavailable: "Unavailable", unknown: "Unknown" },
    message: { sending: "Sending…", sent: "{action} sent", unsupported: "This entity does not support that action", loadFailed: "Could not open the home dashboard", incompatible: "Unsupported HA Entity Contract protocol version {version}" },
    action: { turnOn: "Turn on", turnOff: "Turn off", toggle: "Toggle", setBrightness: "Brightness", setColor: "Color", setColorTemperature: "Color temperature", setTemperature: "Temperature", setHvacMode: "HVAC mode", open: "Open", close: "Close", stop: "Stop", setPosition: "Position", openTilt: "Open tilt", closeTilt: "Close tilt", stopTilt: "Stop tilt", setTiltPosition: "Tilt position", setPercentage: "Speed", oscillate: "Oscillate", lock: "Lock", unlock: "Unlock", play: "Play", pause: "Pause", setVolume: "Volume", playMedia: "Play media", activate: "Activate", run: "Run", press: "Press", trigger: "Trigger", setValue: "Set value", selectOption: "Select", setDateTime: "Set date and time", increment: "Increment", decrement: "Decrement", reset: "Reset", start: "Start", cancel: "Cancel", finish: "Finish", change: "Change", returnToBase: "Return to base", locate: "Locate", cleanSpot: "Clean spot", startMowing: "Start mowing", dock: "Dock", setHumidity: "Humidity", setMode: "Mode", setOperationMode: "Operation mode", disarm: "Disarm", armHome: "Arm home", armAway: "Arm away", armNight: "Arm night", sendCommand: "Send command", getForecast: "Get forecast", getItems: "Get items", addItem: "Add item", updateItem: "Update item", removeItem: "Remove item" },
    domain: { light: "Light", switch: "Switch", sensor: "Sensor", binary_sensor: "Binary sensor", climate: "Climate", cover: "Cover", lock: "Lock", fan: "Fan", media_player: "Media player", camera: "Camera", person: "Person", device_tracker: "Device tracker", automation: "Automation", scene: "Scene", script: "Script", vacuum: "Vacuum", weather: "Weather", alarm_control_panel: "Alarm panel", button: "Button", input_button: "Input button", number: "Number", input_number: "Input number", select: "Select", input_select: "Input select", humidifier: "Humidifier", water_heater: "Water heater", valve: "Valve", lawn_mower: "Lawn mower", timer: "Timer", counter: "Counter", calendar: "Calendar", todo: "To-do list" },
    field: { state: "State", percent: "Percent", brightness: "Brightness", transition: "Transition", rgb_color: "RGB color", kelvin: "Kelvin", temperature: "Temperature", target_temp_high: "Maximum temperature", target_temp_low: "Minimum temperature", mode: "Mode", hvac_mode: "HVAC mode", position: "Position", percentage: "Percentage", oscillating: "Oscillating", level: "Volume", option: "Option", value: "Value", duration: "Duration", code: "Code", backup: "Create backup", skip_condition: "Skip condition", color: "Color", targetTemperature: "Target temperature", targetHumidity: "Target humidity", volume: "Volume", speed: "Speed" },
  },
};

messages["zh-CN"].action.openDoor = "开门";
messages["en-US"].action.openDoor = "Open door";
messages["zh-CN"].option = { yes: "是", no: "否", eco: "节能", boost: "增强", normal: "标准" };
messages["en-US"].option = { yes: "Yes", no: "No", eco: "Eco", boost: "boost", normal: "Normal" };
messages["zh-CN"].automation = { lastTriggered: "上次触发", runActions: "运行操作", never: "从未触发" };
messages["en-US"].automation = { lastTriggered: "Last triggered", runActions: "Run actions", never: "Never" };
messages["zh-CN"].timer = { idle: "空闲", paused: "已暂停", set: "设置", start: "启动", pause: "暂停", cancel: "取消", finish: "完成" };
messages["en-US"].timer = { idle: "Idle", paused: "Paused", set: "Set", start: "Start", pause: "Pause", cancel: "Cancel", finish: "Finish" };
messages["zh-CN"].script = { idle: "空闲", running: "运行中" };
messages["en-US"].script = { idle: "Idle", running: "Running" };
messages["zh-CN"].siren = { moreControls: "更多控制", tone: "音调", volume: "音量", duration: "持续时间" };
messages["en-US"].siren = { moreControls: "More controls", tone: "Tone", volume: "Volume", duration: "Duration" };
messages["zh-CN"].binarySensor = { low: "电量低", normal: "正常", cold: "低温", connected: "已连接", disconnected: "已断开", open: "打开", closed: "关闭", gasDetected: "检测到燃气", clear: "正常", hot: "高温", lightDetected: "检测到光线", noLight: "无光线", unlocked: "未锁", locked: "已锁", wet: "潮湿", dry: "干燥", detected: "已检测", moving: "移动中", stopped: "已停止", occupied: "有人", pluggedIn: "已插入", unplugged: "未插入", powerDetected: "检测到电源", noPower: "无电源", present: "在场", away: "离开", problem: "故障", ok: "正常", running: "运行中", notRunning: "未运行", unsafe: "不安全", safe: "安全", smokeDetected: "检测到烟雾", soundDetected: "检测到声音", tampering: "被篡改", vibrationDetected: "检测到振动", on: "开启", off: "关闭" };
messages["en-US"].binarySensor = { low: "Low", normal: "Normal", cold: "Cold", connected: "Connected", disconnected: "Disconnected", open: "Open", closed: "Closed", gasDetected: "Gas detected", clear: "Clear", hot: "Hot", lightDetected: "Light detected", noLight: "No light", unlocked: "Unlocked", locked: "Locked", wet: "Wet", dry: "Dry", detected: "Detected", moving: "Moving", stopped: "Stopped", occupied: "Occupied", pluggedIn: "Plugged in", unplugged: "Unplugged", powerDetected: "Power detected", noPower: "No power", present: "Present", away: "Away", problem: "Problem", ok: "OK", running: "Running", notRunning: "Not running", unsafe: "Unsafe", safe: "Safe", smokeDetected: "Smoke detected", soundDetected: "Sound detected", tampering: "Tampering", vibrationDetected: "Vibration detected", on: "On", off: "Off" };
Object.assign(messages["zh-CN"].field, { currentTemperature: "当前温度", currentHumidity: "当前湿度", target: "目标温度" });
Object.assign(messages["en-US"].field, { currentTemperature: "Current temperature", currentHumidity: "Current humidity", target: "Target" });
Object.assign(messages["zh-CN"].state, { auto: "自动", heat: "制热", heating: "正在制热", cool: "制冷", cooling: "正在制冷", heat_cool: "自动温控", dry: "除湿", drying: "正在除湿", fan_only: "送风" });
Object.assign(messages["en-US"].state, { auto: "Auto", heat: "Heat", heating: "Heating", cool: "Cool", cooling: "Cooling", heat_cool: "Heat/Cool", dry: "Dry", drying: "Drying", fan_only: "Fan only" });
Object.assign(messages["zh-CN"].state, {
  "clear-night": "晴朗夜间", cloudy: "多云", fog: "有雾", hail: "冰雹", lightning: "雷暴",
  "lightning-rainy": "雷阵雨", partlycloudy: "局部多云", pouring: "大雨", rainy: "有雨",
  snowy: "有雪", "snowy-rainy": "雨夹雪", sunny: "晴朗", windy: "有风",
  "windy-variant": "风和多云", exceptional: "异常天气",
});
Object.assign(messages["en-US"].state, {
  "clear-night": "Clear night", cloudy: "Cloudy", fog: "Fog", hail: "Hail", lightning: "Lightning",
  "lightning-rainy": "Lightning, rainy", partlycloudy: "Partly cloudy", pouring: "Pouring", rainy: "Rainy",
  snowy: "Snowy", "snowy-rainy": "Snowy, rainy", sunny: "Sunny", windy: "Windy",
  "windy-variant": "Windy, cloudy", exceptional: "Exceptional",
});
messages["zh-CN"].weather = { pressure: "气压", humidity: "湿度", windSpeed: "风速", forecast: "预报：", daily: "每日", hourly: "每小时", today: "今天", yesterday: "昨天", loading: "正在获取天气预报…", empty: "暂无预报数据", unsupported: "此天气实体不提供预报", forecastFailed: "无法获取天气预报", retry: "重试" };
messages["en-US"].weather = { pressure: "Air pressure", humidity: "Humidity", windSpeed: "Wind speed", forecast: "Forecast:", daily: "Daily", hourly: "Hourly", today: "Today", yesterday: "Yesterday", loading: "Loading forecast…", empty: "No forecast available", unsupported: "This weather entity does not provide forecasts", forecastFailed: "Could not load the forecast", retry: "Retry" };
messages["zh-CN"].button = { history: "历史", activity: "活动", pressed: "已按下", justNow: "刚刚", secondsAgo: "{count} 秒前", minuteAgo: "1 分钟前", minutesAgo: "{count} 分钟前", hourAgo: "1 小时前", hoursAgo: "{count} 小时前", dayAgo: "1 天前", daysAgo: "{count} 天前", twentyFourHoursAgo: "24 小时前", now: "现在" };
messages["en-US"].button = { history: "History", activity: "Activity", pressed: "Pressed", justNow: "Just now", secondsAgo: "{count} seconds ago", minuteAgo: "1 minute ago", minutesAgo: "{count} minutes ago", hourAgo: "1 hour ago", hoursAgo: "{count} hours ago", dayAgo: "1 day ago", daysAgo: "{count} days ago", twentyFourHoursAgo: "24 hours ago", now: "Now" };
messages["zh-CN"].event = { history: "历史", activity: "活动", occurred: "事件发生", showMore: "显示更多", noActivity: "没有活动记录。", justNow: "刚刚", secondsAgo: "{count} 秒前", minuteAgo: "1 分钟前", minutesAgo: "{count} 分钟前", hourAgo: "1 小时前", hoursAgo: "{count} 小时前", dayAgo: "1 天前", daysAgo: "{count} 天前", twentyFourHoursAgo: "24 小时前", sevenDaysAgo: "7 天前", now: "现在" };
messages["en-US"].event = { history: "History", activity: "Activity", occurred: "Event occurred", showMore: "Show more", noActivity: "No activity found.", justNow: "Just now", secondsAgo: "{count} seconds ago", minuteAgo: "1 minute ago", minutesAgo: "{count} minutes ago", hourAgo: "1 hour ago", hoursAgo: "{count} hours ago", dayAgo: "1 day ago", daysAgo: "{count} days ago", twentyFourHoursAgo: "24 hours ago", sevenDaysAgo: "7 days ago", now: "Now" };
messages["zh-CN"].number = { history: "历史", activity: "活动", showMore: "显示更多", noActivity: "没有活动记录。", justNow: "刚刚", secondsAgo: "{count} 秒前", minuteAgo: "1 分钟前", minutesAgo: "{count} 分钟前", hourAgo: "1 小时前", hoursAgo: "{count} 小时前", dayAgo: "1 天前", daysAgo: "{count} 天前" };
messages["en-US"].number = { history: "History", activity: "Activity", showMore: "Show more", noActivity: "No activity found.", justNow: "Just now", secondsAgo: "{count} seconds ago", minuteAgo: "1 minute ago", minutesAgo: "{count} minutes ago", hourAgo: "1 hour ago", hoursAgo: "{count} hours ago", dayAgo: "1 day ago", daysAgo: "{count} days ago" };
messages["zh-CN"].date = { justNow: "刚刚", secondsAgo: "{count} 秒前", minuteAgo: "1 分钟前", minutesAgo: "{count} 分钟前", hourAgo: "1 小时前", hoursAgo: "{count} 小时前", dayAgo: "1 天前", daysAgo: "{count} 天前" };
messages["en-US"].date = { justNow: "Just now", secondsAgo: "{count} seconds ago", minuteAgo: "1 minute ago", minutesAgo: "{count} minutes ago", hourAgo: "1 hour ago", hoursAgo: "{count} hours ago", dayAgo: "1 day ago", daysAgo: "{count} days ago" };
messages["zh-CN"].domain.date = "日期";
messages["en-US"].domain.date = "Date";
messages["zh-CN"].domain.datetime = "日期和时间";
messages["en-US"].domain.datetime = "Date and time";
messages["zh-CN"].text = { history: "历史", activity: "活动", showMore: "显示更多", noActivity: "没有活动记录。" };
messages["en-US"].text = { history: "History", activity: "Activity", showMore: "Show more", noActivity: "No activity found." };
messages["zh-CN"].select = { history: "历史", activity: "活动", showMore: "显示更多", noActivity: "没有活动记录。" };
messages["en-US"].select = { history: "History", activity: "Activity", showMore: "Show more", noActivity: "No activity found." };
messages["zh-CN"].image = { justNow: "刚刚", secondsAgo: "{count} 秒前", minuteAgo: "1 分钟前", minutesAgo: "{count} 分钟前", hourAgo: "1 小时前", hoursAgo: "{count} 小时前", dayAgo: "1 天前", daysAgo: "{count} 天前", loading: "正在加载图片…", failed: "无法加载图片" };
messages["en-US"].image = { justNow: "Just now", secondsAgo: "{count} seconds ago", minuteAgo: "1 minute ago", minutesAgo: "{count} minutes ago", hourAgo: "1 hour ago", hoursAgo: "{count} hours ago", dayAgo: "1 day ago", daysAgo: "{count} days ago", loading: "Loading image…", failed: "Could not load image" };
messages["zh-CN"].camera = { loading: "正在获取快照…", empty: "暂无摄像头快照", unavailable: "摄像头当前不可用", failed: "无法获取摄像头快照", refresh: "刷新快照", updated: "快照时间：{time}" };
messages["en-US"].camera = { loading: "Loading snapshot…", empty: "No camera snapshot", unavailable: "Camera is unavailable", failed: "Could not load camera snapshot", refresh: "Refresh snapshot", updated: "Snapshot: {time}" };
messages["zh-CN"].domain.event = "事件";
messages["en-US"].domain.event = "Event";
messages["zh-CN"].todo = { addItem: "添加事项", active: "进行中", completed: "已完成", completedActions: "已完成事项操作", removeCompleted: "移除已完成事项", loading: "正在加载待办事项…", empty: "没有待办事项", complete: "完成 {item}", restore: "恢复 {item}", unsupported: "此实体不提供待办事项列表", loadFailed: "无法加载待办事项", addFailed: "无法添加待办事项", updateFailed: "无法更新待办事项", removeFailed: "无法移除已完成事项" };
messages["en-US"].todo = { addItem: "Add item", active: "Active", completed: "Completed", completedActions: "Completed item actions", removeCompleted: "Remove completed items", loading: "Loading to-do items…", empty: "No active items", complete: "Complete {item}", restore: "Restore {item}", unsupported: "This entity does not provide to-do items", loadFailed: "Could not load to-do items", addFailed: "Could not add the item", updateFailed: "Could not update the item", removeFailed: "Could not remove completed items" };

messages["zh-CN"].alarm = { home: "在家", away: "离家", night: "夜间", disarmed: "已撤防", stateDisarmed: "已撤防", stateArmedHome: "在家布防", stateArmedAway: "离家布防", stateArmedNight: "夜间布防", stateArmedVacation: "假期布防", stateArmedCustomBypass: "自定义旁路布防", stateArming: "正在布防", stateDisarming: "正在撤防", statePending: "等待中", stateTriggered: "已触发", enterCode: "输入报警主机密码", confirm: "确认" };
messages["en-US"].alarm = { home: "Home", away: "Away", night: "Night", disarmed: "Disarmed", stateDisarmed: "Disarmed", stateArmedHome: "Armed home", stateArmedAway: "Armed away", stateArmedNight: "Armed night", stateArmedVacation: "Armed vacation", stateArmedCustomBypass: "Armed custom bypass", stateArming: "Arming", stateDisarming: "Disarming", statePending: "Pending", stateTriggered: "Triggered", enterCode: "Enter alarm code", confirm: "Confirm" };

Object.assign(messages["zh-CN"].view, { helpers: "助手" });
Object.assign(messages["en-US"].view, { helpers: "Helpers" });
messages["zh-CN"].sensor = { history: "历史", showMore: "显示更多", fiveMinuteAggregated: "5 分钟聚合", hourlyAggregated: "每小时聚合", min: "最低", mean: "平均", max: "最高", change: "变化", sum: "累计", value: "数值", activity: "活动", noActivity: "没有活动记录。", runningSeconds: "已运行 {count} 秒", runningMinutes: "已运行 {count} 分钟", runningHours: "已运行 {count} 小时", runningDays: "已运行 {count} 天" };
messages["en-US"].sensor = { history: "History", showMore: "Show more", fiveMinuteAggregated: "5-minute aggregated", hourlyAggregated: "Hourly aggregated", min: "min", mean: "mean", max: "max", change: "change", sum: "sum", value: "value", activity: "Activity", noActivity: "No activity found.", runningSeconds: "Running for {count} seconds", runningMinutes: "Running for {count} minutes", runningHours: "Running for {count} hours", runningDays: "Running for {count} days" };
messages["zh-CN"].zone = { peopleInZone: "区域内人数" };
messages["en-US"].zone = { peopleInZone: "People in zone" };
messages["zh-CN"].pixelMug = { show: "在 PixelMug 上显示", hide: "停止在 PixelMug 上显示" };
messages["en-US"].pixelMug = { show: "Show on PixelMug", hide: "Stop showing on PixelMug" };
Object.assign(messages["zh-CN"].pixelMug, { tab: "PixelMug", title: "PixelMug \u663e\u793a", description: "\u914d\u7f6e\u6b64\u5b9e\u4f53\u5728 PixelMug \u4e0a\u7684\u72b6\u6001\u8f6e\u64ad\u548c\u4e8b\u4ef6\u63d0\u9192\u3002", carousel: "\u8f6e\u64ad\u663e\u793a\u72b6\u6001", carouselHint: "\u5c06\u6b64\u5b9e\u4f53\u52a0\u5165 PixelMug \u72b6\u6001\u8f6e\u64ad\u3002", displayName: "\u663e\u793a\u540d\u79f0", notifications: "\u4e8b\u4ef6\u901a\u77e5", notificationsHint: "\u72b6\u6001\u53d8\u5316\u65f6\u663e\u793a 30 \u79d2\u63d0\u9192\u5361\u7247\u3002", sound: "\u901a\u77e5\u97f3\u6548", soundHint: "\u4e8b\u4ef6\u63d0\u9192\u51fa\u73b0\u65f6\u64ad\u653e\u63d0\u793a\u97f3\u3002", sync: "\u540c\u6b65\u5230 PixelMug", syncing: "\u6b63\u5728\u540c\u6b65...", synced: "\u5df2\u540c\u6b65\u5230 PixelMug\u3002" });
Object.assign(messages["en-US"].pixelMug, { tab: "PixelMug", title: "PixelMug display", description: "Configure this entity's carousel state and event reminders.", carousel: "Show in carousel", carouselHint: "Add this entity to the PixelMug state carousel.", displayName: "Display name", notifications: "Event notifications", notificationsHint: "Show a 30-second card when its state changes.", sound: "Notification sound", soundHint: "Play a prompt sound when the reminder appears.", sync: "Sync to PixelMug", syncing: "Syncing...", synced: "Synced to PixelMug." });
Object.assign(messages["zh-CN"].pixelMug, { dashboardEmptyTitle: "尚未设置轮播实体", dashboardEmptyBody: "可在实体详情页的 PixelMug 标签中开启状态轮播。" });
Object.assign(messages["en-US"].pixelMug, { dashboardEmptyTitle: "No carousel entities", dashboardEmptyBody: "Enable state carousel from an entity's PixelMug tab." });
messages["zh-CN"].pixelMug.sensorDescription = "\u914d\u7f6e\u6b64\u4f20\u611f\u5668\u5728 PixelMug \u4e0a\u7684\u72b6\u6001\u8f6e\u64ad\u3002";
messages["en-US"].pixelMug.sensorDescription = "Configure this sensor's state carousel on PixelMug.";
messages["zh-CN"].pixelMug.loading = "\u6b63\u5728\u4ece PixelMug \u8bfb\u53d6\u914d\u7f6e...";
messages["en-US"].pixelMug.loading = "Loading configuration from PixelMug...";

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
