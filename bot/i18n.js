const messages = {
  "en-US": {
    bindCommand: "Bind a PixelMugS1",
    dashboardCommand: "Connect a Home Assistant home",
    statusCommand: "Show saved Home Assistant connections",
    privateChat: "Open the dashboard in a private chat.",
    connected: "Connected",
    offline: "Offline",
    noHomes: "No saved connections yet.",
    open: "Connect a home",
    help: "Send /ha to open the dashboard.",
    bind: "Bind a PixelMugS1 to use the Home Assistant dashboard.",
    contactWelcome: "Hi, I’m HA Dashboard! I bring Home Assistant device states and automation reminders to your PixelMug. You can even confirm a reminder with a tap. Bind your PixelMug S1 below, then send /ha to get started.",
    groupWelcome: "Hi everyone, I’m HA Dashboard! I bring Home Assistant device states and automation reminders to PixelMug, with tap-to-confirm reminders. To set up your dashboard, send me /ha in a private chat.",
    bindButton: "Bind PixelMugS1",
    authorized: "Home Assistant authorized. Switch back to the original PixelMug panel in Bubble.",
    signInFailed: "Home Assistant sign-in failed. Switch back to Bubble and try again.",
    linkExpired: "This login link is invalid or has expired. Start again in Bubble.",
    botStopped: "The Bot stopped. Start again in Bubble.",
  },
  "zh-CN": {
    bindCommand: "绑定 PixelMugS1",
    dashboardCommand: "连接 Home Assistant 家庭",
    statusCommand: "查看已保存的 Home Assistant 连接",
    privateChat: "请在冒泡私聊中打开家庭面板。",
    connected: "已连接",
    offline: "未连接",
    noHomes: "暂无保存的连接。",
    open: "连接家庭",
    help: "发送 /ha 打开家庭面板。",
    bind: "绑定 PixelMugS1 后即可设置家庭状态看板和自动化提醒。",
    contactWelcome: "你好，我是 HA Dashboard！你可以在 PixelMug 上查看 Home Assistant 的设备状态、接收自动化提醒，还能轻触确认。点击下方按钮绑定 PixelMug S1，再发送 /ha 开始设置。",
    groupWelcome: "大家好，我是 HA Dashboard！我能把 Home Assistant 的设备状态和自动化提醒带到 PixelMug，收到需要确认的提醒时轻触一下即可。想设置自己的看板，请私聊我并发送 /ha。",
    bindButton: "绑定 PixelMugS1",
    authorized: "Home Assistant 授权成功，请切回冒泡里的原 PixelMug 面板。",
    signInFailed: "Home Assistant 授权失败，请切回冒泡重试。",
    linkExpired: "登录链接无效或已过期，请回到冒泡重新发起授权。",
    botStopped: "Bot 已停止，请回到冒泡重新发起授权。",
  },
};

export function localeFromContext(ctx) {
  const source = ctx.chat?.language || ctx.from?.language || process.env.APP_LOCALE || "";
  return String(source).toLowerCase().startsWith("zh") ? "zh-CN" : "en-US";
}

export function botText(locale, key) {
  return messages[locale]?.[key] ?? messages["en-US"][key];
}

export function localizedCommand(command, key) {
  const description = botText("en-US", key);
  return { command, description, descTranslations: { en: description, "zh-CN": botText("zh-CN", key) } };
}
