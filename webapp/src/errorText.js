// Bubble WebApp's response boundary supplies an error message, including errors from older Bots.
const chinese = new Map(Object.entries({
  "BubbleWebApp requires JeeWeb bridge": "请在冒泡内打开 HA Dashboard。",
  "The bot has not configured an MPS ID and version.": "Bot 尚未配置杯端应用 ID 和版本。",
  "Bind a PixelMugS1 to this chat before opening the dashboard.": "请先在当前会话绑定 PixelMugS1，再打开看板。",
  "Timed out waiting for the PixelMug app to start.": "等待 PixelMug 应用启动超时。",
  "The PixelMug app was installed but failed to run.": "杯端应用已安装，但启动失败。",
  "The PixelMug app installation failed.": "杯端应用安装失败。",
  "Open /ha in an authorized private chat to set up Home Assistant.": "请在已授权的冒泡私聊中发送 /ha，再设置 Home Assistant。",
  "Open the Home Assistant dashboard in a private chat.": "请在冒泡私聊中打开家庭面板。",
  "Open the official dashboard in a private chat": "请在冒泡私聊中打开官方家庭面板。",
  "Unable to identify the Bubble user": "无法识别当前冒泡用户。",
  "This Bot is linked to another Bubble user.": "此 Bot 已关联另一个冒泡用户。",
  "This saved Home Assistant connection was not found.": "找不到这条 Home Assistant 连接记录。",
  "Saved Relay connection not found": "找不到这条 Relay 连接记录。",
  "Finish or cancel the sign-in before removing this connection.": "请完成或取消登录，再移除该连接。",
  "A sign-in is already in progress.": "已有一项登录正在进行。",
  "This address is already saved. Open the saved connection.": "该地址已保存，请打开已有连接。",
  "This connection changed. Open it again from the home list.": "连接信息已更新，请从家庭列表重新打开。",
  "Authorize this Home Assistant connection first.": "请先授权此 Home Assistant 连接。",
  "Open the Home Assistant connection first.": "请先打开 Home Assistant 连接。",
  "Connect your household first": "请先连接家庭。",
  "Home Assistant authorization was cancelled. Start again in Bubble.": "Home Assistant 授权已取消，请回到冒泡重新发起授权。",
  "Home Assistant did not return a refresh token.": "Home Assistant 未返回刷新令牌。",
  "Home Assistant authorization expired or was revoked. Sign in again.": "Home Assistant 授权已过期或撤销，请重新登录。",
  "The sign-in link expired. Please try again.": "登录链接已过期，请重试。",
  "Ha-dashboard Bot could not connect to Home Assistant. Check the address and port.": "HA Dashboard Bot 无法连接 Home Assistant，请检查地址和端口。",
  "Ha-dashboard Bot could not reach Home Assistant's authorization endpoint.": "HA Dashboard Bot 无法访问 Home Assistant 的授权接口。",
  "The HA Dashboard Bot needs a LAN IPv4 address reachable from the phone. Connect the Studio computer and phone to the same local network.": "手机需要能访问 HA Dashboard Bot 的局域网 IPv4 地址。请将 Studio 电脑和手机连接到同一局域网。",
  "Enter a reachable local Home Assistant URL, such as http://192.168.0.104:8123.": "请输入可访问的 Home Assistant 局域网地址，例如 http://192.168.0.104:8123。",
  "Unable to reach the Connector relay": "无法连接 Connector 中继服务。",
  "Connector relay request failed": "Connector 中继请求失败。",
  "Enter a six-letter invitation code": "请输入由六个字母组成的邀请码。",
  "Invitation is invalid, expired, or already used": "邀请码无效、已过期或已使用。",
  "Too many redemption attempts": "兑换尝试次数过多，请稍后再试。",
  "This user already has a household": "此账号已关联一个 Relay 家庭。",
  "Household not found": "找不到该 Relay 家庭。",
  "Invalid household credentials": "Relay 家庭凭据无效。",
  "Unauthorized": "Relay 授权失败。",
  "Home Assistant Relay session is offline": "Home Assistant 的 Relay 会话已离线。",
  "Cannot identify the PixelMug": "无法识别 PixelMug。",
  "The PixelMug is already assigned to another household": "这只 PixelMug 已分配给另一个家庭。",
  "Bind a PixelMugS1 to this chat first": "请先在当前会话绑定 PixelMugS1。",
  "Invalid dashboard configuration": "看板配置无效。",
  "Invalid PixelMug automation or receiving device": "提醒自动化或接收设备无效。",
  "Invalid PixelMug short name": "杯上短名无效。",
  "Unknown PixelMug entity": "找不到指定的看板实体。",
  "Invalid PixelMug display fields": "所选展示字段无效。",
  "An automation is already configured in another chat": "其中一条自动化已在另一个会话中配置。",
  "PixelMug configuration is too large.": "杯端配置超出大小限制。",
}));

const patterns = [
  [/^Ha-dashboard Bot could not reach Home Assistant at (.+)\. Check the address and port\.$/, address => `HA Dashboard Bot 无法访问 ${address}，请检查地址和端口。`],
  [/^No Home Assistant sign-in service responded at (.+)\. Check the address and port\.$/, address => `地址 ${address} 的 Home Assistant 登录服务没有响应，请检查地址和端口。`],
  [/^Home Assistant authorization failed \(HTTP (\d+)\)\.$/, code => `Home Assistant 授权失败（HTTP ${code}）。`],
  [/^PixelMug could not start the MPS app \(code (.+)\)\.$/, code => `PixelMug 无法启动杯端应用（错误码 ${code === "unknown" ? "未知" : code}）。`],
  [/^The PixelMug app installation failed \(code ([-+]?\d+)\)\.$/, code => `杯端应用安装失败（错误码 ${code}）。`],
  [/^WebApp request timed out:/, () => "请求超时，请重试。"],
  [/^WebApp send failed:/, () => "无法向 Bot 发送请求，请重新打开面板后再试。"],
  [/^Device call timed out:/, () => "设备响应超时，请确认 PixelMug 在线后重试。"],
];

export function localizeError(message, locale) {
  if (!message || locale !== "zh-CN") return message;
  if (chinese.has(message)) return chinese.get(message);
  for (const [pattern, format] of patterns) {
    const match = pattern.exec(message);
    if (match) return format(match[1]);
  }
  return message;
}
