import { createReadStream } from "node:fs";
import { Buffer } from "node:buffer";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { HassBridge, HassExternalBridge, HassWebAppGateway } from "../../jeejio-bubble/devices/hass/index.js";
import PixelMugS1 from "../../jeejio-bubble/devices/ext/PixelMugS1_1.0.ext.js";
import { BubbleBot, InlineKeyboard } from "../../jeejio-bubble/sdk/BubbleSDK.js";
import config from "./config.js";
import { HAIconResolver } from "./ha-icon-resolver.js";
import { PixelMugStateChannel } from "./pixelmug-state-channel.js";
import { EXTERNAL_GATEWAY_PREFIX, withBridgeMode, withMpsLaunch } from "../webapp/src/gatewayMode.js";

const appRoot = fileURLToPath(new URL("..", import.meta.url));
const mpsRoot = join(appRoot, "..");
const mdiRoot = join(appRoot, "node_modules", "@mdi", "svg", "svg");
const port = Number(process.env.HA_DASHBOARD_PORT || config.webapp?.port || 8791);
const host = process.env.HA_DASHBOARD_HOST || config.webapp?.host;
const mpsLaunch = {
  id: process.env.MPS_ID || config.mpsID,
  version: process.env.MPS_VERSION || config.mpsVersion,
};
const webAppUrl = withMpsLaunch(
  config.webapp?.url || `http://${host}:${port}/ha-dashboard/webapp/dist/index.html`,
  mpsLaunch
);
const externalWebAppUrl = withBridgeMode(webAppUrl, "external");
const allowedUsers = new Set((config.webapp?.allowedUsers || []).map(String));

if (!host && !config.webapp?.url) throw new Error("Configure webapp.host or webapp.url in bot/config.js");

const WebSocketImpl = await resolveWebSocket();
const hass = new HassBridge({
  baseUrl: process.env.HASS_BASE_URL || config.hass?.baseUrl,
  token: process.env.HASS_TOKEN || config.hass?.token,
  debug: process.env.HASS_DEBUG === "1" || Boolean(config.hass?.debug),
  WebSocket: WebSocketImpl,
});
const hassExtern = new HassExternalBridge({
  baseUrl: process.env.HASS_EXTERN_BASE_URL || config.hassExtern?.baseUrl,
  token: process.env.HASS_EXTERN_TOKEN || config.hassExtern?.token,
  debug: process.env.HASS_EXTERN_DEBUG === "1" || Boolean(config.hassExtern?.debug),
  WebSocket: WebSocketImpl,
});
const bot = new BubbleBot(process.env.BUBBLE_BOT_TOKEN || config.bubble?.token, {
  apiBaseUrl: config.bubble?.apiBaseUrl,
  debug: process.env.BUBBLE_DEBUG === "1",
  observeWebAppDeviceCalls: true,
  webAppDeviceAccess: "any",
});
const pixelMug = new PixelMugS1();
bot.registerDevices([pixelMug]);
const gateway = new HassWebAppGateway({
  bridge: hass,
  bot,
  allowControl: config.webapp?.allowControl !== false,
  authorize: ({ ctx }) => isAllowedUser(ctx.from),
});
const externalGateway = new HassWebAppGateway({
  bridge: hassExtern,
  bot,
  prefix: EXTERNAL_GATEWAY_PREFIX,
  allowControl: config.webapp?.allowControl !== false,
  authorize: ({ ctx }) => isAllowedUser(ctx.from),
});
const iconResolver = new HAIconResolver(hass);
const externalIconResolver = new HAIconResolver(hassExtern);
const bridgeStartupErrors = new Map();
const pixelMugChannel = await new PixelMugStateChannel({
  bot,
  device: pixelMug,
  bridges: { lan: hass, external: hassExtern },
  storagePath: join(appRoot, "bot", ".data", "pixelmug-subscriptions.json"),
}).load();
const pixelMugBridgeUnsubscribers = [
  hass.on("ha.state_changed", (event) => pixelMugChannel.handleStateChanged("lan", event)),
  hassExtern.on("ha.state_changed", (event) => pixelMugChannel.handleStateChanged("external", event)),
];

bot.on("error", (ctx) => console.error("[ha-dashboard]", ctx.error));
bot.on("device_call:error", (ctx) => {
  console.error("[ha-dashboard] PixelMug async RPC failed", {
    traceId: ctx.deviceCall?.traceId,
    chatId: ctx.deviceCall?.chat?.id,
    slot: ctx.deviceCall?.slot,
    method: ctx.deviceCall?.rpc?.method,
    code: ctx.deviceCall?.code ?? ctx.deviceCall?.error?.code,
    message: ctx.deviceCall?.error?.message || ctx.error?.message,
  });
});
bot.on("device_call:timeout", (ctx) => {
  console.warn("[ha-dashboard] PixelMug async RPC timed out", {
    traceId: ctx.deviceCall?.traceId,
    chatId: ctx.deviceCall?.chat?.id,
    slot: ctx.deviceCall?.slot,
    method: ctx.deviceCall?.rpc?.method,
    timeoutMillis: ctx.deviceCall?.timeoutMillis,
  });
});
bot.on("device_notify", async (ctx) => {
  try {
    await pixelMugChannel.handleDeviceNotify(ctx);
  } catch (error) {
    console.error("[ha-dashboard] PixelMug device notification failed", error);
  }
});
bot.on("message", async (ctx) => {
  const command = extractCommand(ctx.message?.content || ctx.message?.text);
  if (command.toLowerCase() === "/binddevice") {
    await ctx.sendBindDevice({
      content: "Bind PixelMugS1 before selecting dashboard entities for the mug.",
      actionButtonTitle: "Bind PixelMugS1",
    });
    return;
  }
  if (command === "/ha" || command === "/dashboard") {
    await ctx.sendKeyboard(
      "打开 Home Assistant 家庭面板",
      new InlineKeyboard()
        .url("局域网面板", webAppUrl)
        .url("外网面板", externalWebAppUrl)
    );
    return;
  }
  if (command === "/ha_status") {
    await ctx.sendMarkdown(`\`\`\`json\n${JSON.stringify(summary(), null, 2)}\n\`\`\``);
    return;
  }
  await ctx.sendText("发送 /ha 打开家庭面板，或 /ha_status 查看连接状态。");
});

let server;
try {
  gateway.start();
  externalGateway.start();
  registerDashboardGateway(gateway, hass, iconResolver, "lan");
  registerDashboardGateway(externalGateway, hassExtern, externalIconResolver, "external");
  const bridgeResults = await Promise.allSettled([
    startBridge("lan", hass),
    startBridge("external", hassExtern),
  ]);
  if (bridgeResults.every((result) => result.status === "rejected")) {
    throw new AggregateError(
      bridgeResults.map((result) => result.reason),
      "Unable to connect either the LAN or external Home Assistant bridge"
    );
  }
  server = await serveStatic();
  await bot.setCommands([
    { command: "bindDevice", description: "Bind PixelMugS1" },
    { command: "ha", description: "打开 Home Assistant 家庭面板" },
    { command: "ha_status", description: "查看 Home Assistant 连接状态" },
  ]);
  await bot.start({ device: true });
  console.log("[ha-dashboard] running", summary());
  console.log(`[ha-dashboard] ${webAppUrl}`);
  console.log(`[ha-dashboard] external ${externalWebAppUrl}`);
} catch (error) {
  gateway.stop();
  externalGateway.stop();
  await Promise.allSettled([hass.stop(), hassExtern.stop()]);
  throw error;
}

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    if (stopping) return;
    stopping = true;
    await bot.stop();
    for (const unsubscribe of pixelMugBridgeUnsubscribers.splice(0)) unsubscribe();
    gateway.stop();
    externalGateway.stop();
    await Promise.allSettled([hass.stop(), hassExtern.stop()]);
    await new Promise((resolve) => server?.close(resolve));
  });
}

function isAllowedUser(from) {
  if (allowedUsers.size === 0) return true;
  const identities = typeof from === "string" ? [from] : [from?.id, from?.userId, from?.name, from?.userName];
  return identities.some((value) => value != null && allowedUsers.has(String(value)));
}

function dashboardEntity(bridge, entityId) {
  const entity = bridge.entities.get(entityId);
  if (!entity) throw requestError(404, "Unknown entity");
  return entity;
}

function extractCommand(value) {
  return String(value || "").match(/\/[\w-]+(?:@[\w-]+)?/)?.[0].split("@")[0] || "";
}

function summary() {
  return {
    lan: bridgeSummary(hass),
    external: bridgeSummary(hassExtern),
  };
}

function bridgeSummary(bridge) {
  const name = bridge === hassExtern ? "external" : "lan";
  return {
    connected: bridge.client.connected,
    startupError: bridgeStartupErrors.get(name)?.message,
    home: bridge.config?.location_name,
    entities: bridge.entities.list().length,
    devices: bridge.registries.devices.size,
    areas: bridge.registries.areas.size,
    floors: bridge.registries.floors.size,
    labels: bridge.registries.labels.size,
  };
}

async function startBridge(name, bridge) {
  try {
    await bridge.start();
    bridgeStartupErrors.delete(name);
    console.log(`[ha-dashboard] ${name} Home Assistant bridge connected`);
    return bridge;
  } catch (error) {
    bridgeStartupErrors.set(name, error);
    console.warn(
      `[ha-dashboard] ${name} Home Assistant bridge unavailable; continuing with the other bridge:`,
      error.message
    );
    throw error;
  }
}

async function resolveWebSocket() {
  if (typeof globalThis.WebSocket === "function") return globalThis.WebSocket;
  try {
    const module = await import("ws");
    return module.WebSocket || module.default;
  } catch {
    throw new Error("This Node version has no WebSocket. Install the 'ws' package or use Node 22+.");
  }
}

function serveStatic() {
  const httpServer = createServer(async (request, response) => {
    try {
      const url = new URL(request.url || "/", `http://${request.headers.host || "localhost"}`);
      const mdiMatch = url.pathname.match(/^\/mdi\/([a-z0-9-]+)\.svg$/);
      if (mdiMatch) {
        const iconPath = join(mdiRoot, `${mdiMatch[1]}.svg`);
        if (!(await stat(iconPath)).isFile()) return send(response, 404, "Not found");
        response.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "public, max-age=31536000, immutable" });
        createReadStream(iconPath).pipe(response);
        return;
      }
      const pathname = url.pathname === "/" ? "/ha-dashboard/webapp/dist/index.html" : decodeURIComponent(url.pathname);
      const filePath = normalize(join(mpsRoot, pathname));
      const rel = relative(mpsRoot, filePath);
      if (rel.startsWith("..") || rel === "") return send(response, 403, "Forbidden");
      const publicPath = rel.replaceAll("\\", "/");
      if (!publicPath.startsWith("ha-dashboard/webapp/dist/")) {
        return send(response, 403, "Forbidden");
      }
      if (!(await stat(filePath)).isFile()) return send(response, 404, "Not found");
      response.writeHead(200, { "content-type": mime(filePath), "cache-control": "no-store" });
      createReadStream(filePath).pipe(response);
    } catch {
      send(response, 404, "Not found");
    }
  });
  return new Promise((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, "0.0.0.0", () => resolve(httpServer));
  });
}

function requestError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function registerDashboardGateway(targetGateway, bridge, resolver, source) {
  pixelMugChannel.registerGateway(targetGateway, source);
  targetGateway.register("icons.resolve", async (ctx) => {
    targetGateway.touchSession(ctx);
    const entityIds = ctx.webAppData?.payload?.entityIds;
    if (!Array.isArray(entityIds) || entityIds.length > 250) {
      throw requestError(400, "entityIds must be an array of at most 250 items");
    }
    return resolver.resolveMany(entityIds);
  });

  targetGateway.register("image.get", async (ctx) => {
    targetGateway.touchSession(ctx);
    const entityId = String(ctx.webAppData?.payload?.entityId || "");
    const entity = dashboardEntity(bridge, entityId);
    if (!entity || entity.domain !== "image") throw requestError(404, "Unknown image entity");
    const entityPicture = entity.attributes?.entity_picture;
    const image = await bridge.client.entityImage(entityPicture);
    if (!String(image.contentType).toLowerCase().startsWith("image/")) throw requestError(502, "Home Assistant returned a non-image response");
    if (image.content.length > 5 * 1024 * 1024) throw requestError(413, "Image exceeds the 5 MB dashboard limit");
    return { entityId, contentType: image.contentType, data: Buffer.from(image.content).toString("base64"), updatedAt: entity.state };
  });

  targetGateway.register("camera.snapshot.get", async (ctx) => {
    targetGateway.touchSession(ctx);
    const payload = ctx.webAppData?.payload || {};
    const entityId = String(payload.entityId || "");
    const entity = dashboardEntity(bridge, entityId);
    if (!entity || entity.domain !== "camera") throw requestError(404, "Unknown camera entity");
    const boundedDimension = (value, fallback, maximum) => {
      const parsed = Number(value);
      return Number.isFinite(parsed) ? Math.min(maximum, Math.max(1, Math.round(parsed))) : fallback;
    };
    const image = await bridge.client.cameraImage(entityId, {
      width: boundedDimension(payload.width, 1280, 1920),
      height: boundedDimension(payload.height, 720, 1080),
      timeoutMillis: 10000,
    });
    if (!String(image.contentType).toLowerCase().startsWith("image/")) throw requestError(502, "Home Assistant returned a non-image response");
    if (image.content.length > 5 * 1024 * 1024) throw requestError(413, "Camera snapshot exceeds the 5 MB dashboard limit");
    return { entityId, contentType: image.contentType, data: Buffer.from(image.content).toString("base64"), updatedAt: new Date().toISOString() };
  });

  targetGateway.register("history.get", async (ctx) => {
    targetGateway.touchSession(ctx);
    const payload = ctx.webAppData?.payload || {};
    const entityId = String(payload.entityId || "");
    dashboardEntity(bridge, entityId);
    const hours = Math.min(168, Math.max(1, Number(payload.hours) || 24));
    const end = new Date();
    const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
    const history = await bridge.client.request("history/history_during_period", {
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      entity_ids: [entityId],
      minimal_response: false,
      no_attributes: true,
    });
    return { entityId, start: start.toISOString(), end: end.toISOString(), states: history?.[entityId] || [] };
  });

  targetGateway.register("statistics.get", async (ctx) => {
    targetGateway.touchSession(ctx);
    const { entityId, start, end, hours } = historyWindow(ctx.webAppData?.payload, bridge);
    const statistics = await bridge.client.request("recorder/statistics_during_period", {
      start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: [entityId], period: hours <= 24 ? "5minute" : "hour",
    });
    return { entityId, statistics: statistics?.[entityId] || [] };
  });

  targetGateway.register("logbook.get", async (ctx) => {
    targetGateway.touchSession(ctx);
    const { entityId, start, end } = historyWindow(ctx.webAppData?.payload, bridge);
    const events = await bridge.client.request("logbook/get_events", {
      start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [entityId],
    });
    return { entityId, events: Array.isArray(events) ? events : [] };
  });
}

function historyWindow(payload = {}, bridge) {
  const entityId = String(payload.entityId || "");
  dashboardEntity(bridge, entityId);
  const hours = Math.min(168, Math.max(1, Number(payload.hours) || 24));
  const end = new Date();
  return { entityId, end, hours, start: new Date(end.getTime() - hours * 60 * 60 * 1000) };
}

function send(response, status, body) {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  response.end(body);
}

function mime(path) {
  return ({ ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" })[extname(path)] || "application/octet-stream";
}
