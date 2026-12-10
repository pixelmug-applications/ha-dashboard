import { join } from "node:path";
import { fileURLToPath } from "node:url";
import PixelMugS1 from "@jeejio-bubble/bot/devices/pixelmug-s1/ext";
import { BubbleBot, InlineKeyboard } from "@jeejio-bubble/bot/sdk";
import { createHostedDashboard } from "./hosted-dashboard.js";
import { LocalOAuthAuth, registerLocalAuth } from "./local-auth.js";
import { DashboardHome } from "./dashboard-home.js";
import { PixelMugStateChannel, PIXELMUG_WEBAPP_ACTIONS, parseRequest } from "./pixelmug-state-channel.js";
import { DeviceConfigSync } from "./device-config-sync.js";
import { withMpsLaunch } from "../common/launch-url.js";
import { botText, localeFromContext, localizedCommand } from "./i18n.js";

const appRoot = fileURLToPath(new URL("..", import.meta.url));
const webAppUrl = withMpsLaunch(requiredEnv("STUDIO_WEBAPP_URL"), {
  id: requiredEnv("STUDIO_MPS_ID"), version: requiredEnv("STUDIO_MPS_VERSION"),
});
const relayOrigin = process.env.HA_RELAY_ORIGIN?.trim();
const enrollmentKey = process.env.HA_RELAY_ENROLLMENT_KEY?.trim();
if (Boolean(relayOrigin) !== Boolean(enrollmentKey)) {
  throw new Error("Set HA_RELAY_ORIGIN and HA_RELAY_ENROLLMENT_KEY together to enable Relay.");
}
const relayEnabled = Boolean(relayOrigin);
const dataDir = process.env.PIXELMUG_DATA_DIR?.trim() || join(appRoot, "bot", ".data");
const bot = new BubbleBot(requiredEnv("BOT_TOKEN"), {
  apiBaseUrl: process.env.BOT_API_BASE_URL,
  debug: process.env.BUBBLE_DEBUG === "1",
  observeWebAppDeviceCalls: true,
  webAppDeviceAccess: "any",
});
const pixelMug = new PixelMugS1();
bot.registerDevices([pixelMug]);
const configSync = new DeviceConfigSync();

const hosted = relayEnabled ? await createHostedDashboard({
  bot, device: pixelMug, configSync,
  config: { baseUrl: relayOrigin, enrollmentKey },
  dataDir: process.env.PIXELMUG_DATA_DIR?.trim() || join(dataDir, "hosted"),
}) : undefined;

const localPanels = new Map();
const localPrefix = "ha.local";
const localAuth = await registerLocalAuth({
  bot, webAppUrl,
  storagePath: join(dataDir, "local-hass.json"),
  async connect(binding, initialToken) {
    let panel = localPanels.get(binding.id);
    if (panel && initialToken && panel.baseUrl !== binding.baseUrl) {
      panel.home.stop();
      localPanels.delete(binding.id);
      void clearSubscriptions(panel);
      panel = undefined;
    } else if (panel && initialToken) {
      panel.home.renew(new LocalOAuthAuth(binding, initialToken));
    }
    if (!panel) {
      const { source } = binding;
      const home = new DashboardHome({
        transport: new LocalOAuthAuth(binding, initialToken),
        onStateChanged: event => channel.handleStateChanged(source, event),
        onNotification: data => channel.handleAutomationNotification(source, data),
      });
      const handlers = new Map();
      const channel = await new PixelMugStateChannel({
        bot, device: pixelMug, configSync, homes: { [source]: home },
        storagePath: join(dataDir, source === "lan" ? "local-pixelmug-subscriptions.json" : `${source}-subscriptions.json`),
      }).load();
      channel.registerConfigurationHandlers({
        register: (name, handler) => handlers.set(name, handler),
      }, source);
      panel = { baseUrl: binding.baseUrl, home, handlers, channel };
      localPanels.set(binding.id, panel);
    }
    await panel.home.start();
    return panel.home;
  },
  async disconnect(binding, { remove }) {
    const panel = localPanels.get(binding.id);
    if (!panel) return;
    localPanels.delete(binding.id);
    panel.home.stop();
    if (remove) void clearSubscriptions(panel);
  },
});

for (const action of PIXELMUG_WEBAPP_ACTIONS) {
  const type = `${localPrefix}.${action}`;
  bot.onWebAppRequest(type, ctx => {
    const { homeId, homeSource } = ctx.webAppData?.payload || {};
    const { id, source, authRequired } = localAuth.requireHome(ctx, homeId);
    if (homeSource !== source) throw requestError(409, "This connection changed. Open it again from the home list.");
    if (authRequired) throw requestError(409, "Authorize this Home Assistant connection first.");
    const panel = localPanels.get(id);
    if (!panel?.home.connected) throw requestError(503, "Open the Home Assistant connection first.");
    if (!ctx.webAppData?.sessionId) throw requestError(400, "HA WebApp request requires sessionId");
    return panel.handlers.get(action)(ctx);
  });
}

function savedHomes(ctx) {
  if (ctx.chat?.type !== "private") throw requestError(403, "Open the Home Assistant dashboard in a private chat.");
  const local = localAuth.list(ctx);
  const remote = hosted?.list(ctx) || [];
  return { lan: true, relay: Boolean(hosted), homes: [...local.homes, ...remote], error: local.error };
}
bot.onWebAppRequest("ha.homes.list", savedHomes);

bot.on("error", ctx => console.error("[ha-dashboard]", ctx.error));
bot.on("device_call:error", ctx => console.error("[ha-dashboard] PixelMug async RPC failed", ctx.deviceCall?.rpc?.method, ctx.error?.message));
bot.on("device_call:timeout", ctx => console.warn("[ha-dashboard] PixelMug async RPC timed out", ctx.deviceCall?.rpc?.method));
bot.on("device_notify", async ctx => {
  const deviceId = String(ctx.from?.id || "");
  if (deviceId) for (const event of pixelMug.parseNotify(ctx.tal?.notify || [])) {
    if (event.name !== "mpyVmEvent") continue;
    const request = parseRequest(event.params?.value);
    if (request?.type === "SYNC" || request?.type === "CFGACK") configSync.report(deviceId, request);
  }
  const channels = [...localPanels.values()].map(panel => panel.channel.handleDeviceNotify(ctx));
  if (hosted) channels.push(hosted.handleDeviceNotify(ctx));
  for (const result of await Promise.allSettled(channels)) {
    if (result.status === "rejected") console.error("[ha-dashboard] PixelMug device notification failed", result.reason);
  }
});
bot.on("contact_added", ctx => sendBindDevice(ctx, "contactWelcome"));
bot.on("joined_group", ctx => sendBindDevice(ctx, "groupWelcome", { mentionOnly: false }));
bot.on("message", async ctx => {
  const command = String(ctx.message?.content || ctx.message?.text || "").match(/\/[\w-]+/)?.[0].toLowerCase();
  if (command === "/binddevice") return sendBindDevice(ctx);
  const locale = localeFromContext(ctx);
  if (command === "/ha" || command === "/dashboard" || command === "/ha_status") {
    if (ctx.chat?.type !== "private") return ctx.sendText(botText(locale, "privateChat"));
    if (command === "/ha_status") {
      const { homes } = savedHomes(ctx);
      const lines = homes.map(home => `${home.name} · ${home.kind === "relay" ? "Relay" : "LAN"} · ${
        botText(locale, home.connected ? "connected" : "offline")}`);
      return ctx.sendText(lines.join("\n") || botText(locale, "noHomes"));
    }
    return ctx.sendKeyboard("Home Assistant", new InlineKeyboard().url(botText(locale, "open"), webAppUrl));
  }
  return ctx.sendText(botText(locale, "help"));
});

try {
  localAuth.start();
  await bot.setCommands([
    localizedCommand("bindDevice", "bindCommand"),
    localizedCommand("ha", "dashboardCommand"),
    localizedCommand("ha_status", "statusCommand"),
  ]);
  await bot.start({ device: true });
  console.log("[ha-dashboard] running", { lan: true, relay: relayEnabled });
} catch (error) {
  await stopDashboard();
  throw error;
}

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    if (stopping) return;
    stopping = true;
    try { await bot.stop(); } finally { await stopDashboard(); }
  });
}

async function stopDashboard() {
  await localAuth.stop();
  for (const panel of localPanels.values()) panel.home.stop();
  await Promise.allSettled([hosted?.stop()]);
}

function clearSubscriptions(panel) {
  return panel.channel.removeSubscriptions().catch(error => console.warn("[ha-dashboard] Unable to clear subscriptions", error.message));
}

function sendBindDevice(ctx, messageKey = "bind", options = {}) {
  const locale = localeFromContext(ctx);
  return ctx.sendBindDevice({ content: botText(locale, messageKey), actionButtonTitle: botText(locale, "bindButton"), ...options });
}

function requestError(code, message) {
  return Object.assign(new Error(message), { code });
}

function requiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}
