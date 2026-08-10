import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { HassBridge, HassWebAppGateway } from "../../jeejio-bubble/devices/hass/index.js";
import { BubbleBot, InlineKeyboard } from "../../jeejio-bubble/sdk/BubbleSDK.js";
import config from "./config.js";
import { HAIconResolver } from "./ha-icon-resolver.js";

const appRoot = fileURLToPath(new URL("..", import.meta.url));
const mpsRoot = join(appRoot, "..");
const mdiRoot = join(appRoot, "node_modules", "@mdi", "svg", "svg");
const port = Number(process.env.HA_DASHBOARD_PORT || config.webapp?.port || 8791);
const host = process.env.HA_DASHBOARD_HOST || config.webapp?.host;
const webAppUrl = config.webapp?.url || `http://${host}:${port}/ha-dashboard/webapp/dist/index.html`;
const allowedUsers = new Set((config.webapp?.allowedUsers || []).map(String));

if (!host && !config.webapp?.url) throw new Error("Configure webapp.host or webapp.url in bot/config.js");

const WebSocketImpl = await resolveWebSocket();
const hass = new HassBridge({
  baseUrl: process.env.HASS_BASE_URL || config.hass?.baseUrl,
  token: process.env.HASS_TOKEN || config.hass?.token,
  debug: process.env.HASS_DEBUG === "1" || Boolean(config.hass?.debug),
  WebSocket: WebSocketImpl,
});
const bot = new BubbleBot(process.env.BUBBLE_BOT_TOKEN || config.bubble?.token, {
  apiBaseUrl: config.bubble?.apiBaseUrl,
  debug: process.env.BUBBLE_DEBUG === "1",
  observeWebAppDeviceCalls: false,
  webAppDeviceAccess: "none",
});
const gateway = new HassWebAppGateway({
  bridge: hass,
  bot,
  allowControl: config.webapp?.allowControl !== false,
  authorize: ({ ctx }) => isAllowedUser(ctx.from),
});
const iconResolver = new HAIconResolver(hass);

bot.on("error", (ctx) => console.error("[ha-dashboard]", ctx.error));
bot.on("message", async (ctx) => {
  const command = extractCommand(ctx.message?.content || ctx.message?.text);
  if (command === "/ha" || command === "/dashboard") {
    await ctx.sendKeyboard("打开 Home Assistant 家庭面板", new InlineKeyboard().url("打开家庭面板", webAppUrl));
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
  await hass.start();
  gateway.start();
  gateway.register("icons.resolve", async (ctx) => {
    gateway.touchSession(ctx);
    const entityIds = ctx.webAppData?.payload?.entityIds;
    if (!Array.isArray(entityIds) || entityIds.length > 250) throw requestError(400, "entityIds must be an array of at most 250 items");
    return iconResolver.resolveMany(entityIds);
  });
  gateway.register("history.get", async (ctx) => {
    gateway.touchSession(ctx);
    const payload = ctx.webAppData?.payload || {};
    const entityId = String(payload.entityId || "");
    if (!hass.entities.get(entityId)) throw requestError(404, "Unknown entity");
    const hours = Math.min(168, Math.max(1, Number(payload.hours) || 24));
    const end = new Date();
    const start = new Date(end.getTime() - hours * 60 * 60 * 1000);
    const history = await hass.client.request("history/history_during_period", {
      start_time: start.toISOString(),
      end_time: end.toISOString(),
      entity_ids: [entityId],
      minimal_response: false,
      no_attributes: true,
    });
    return { entityId, start: start.toISOString(), end: end.toISOString(), states: history?.[entityId] || [] };
  });
  gateway.register("statistics.get", async (ctx) => {
    gateway.touchSession(ctx);
    const { entityId, start, end } = historyWindow(ctx.webAppData?.payload, hass);
    const statistics = await hass.client.request("recorder/statistics_during_period", {
      start_time: start.toISOString(), end_time: end.toISOString(), statistic_ids: [entityId], period: "hour",
    });
    return { entityId, statistics: statistics?.[entityId] || [] };
  });
  gateway.register("logbook.get", async (ctx) => {
    gateway.touchSession(ctx);
    const { entityId, start, end } = historyWindow(ctx.webAppData?.payload, hass);
    const events = await hass.client.request("logbook/get_events", {
      start_time: start.toISOString(), end_time: end.toISOString(), entity_ids: [entityId],
    });
    return { entityId, events: Array.isArray(events) ? events : [] };
  });
  server = await serveStatic();
  await bot.setCommands([
    { command: "ha", description: "打开 Home Assistant 家庭面板" },
    { command: "ha_status", description: "查看 Home Assistant 连接状态" },
  ]);
  await bot.start({ device: false });
  console.log("[ha-dashboard] running", summary());
  console.log(`[ha-dashboard] ${webAppUrl}`);
} catch (error) {
  gateway.stop();
  await hass.stop();
  throw error;
}

let stopping = false;
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, async () => {
    if (stopping) return;
    stopping = true;
    bot.stop();
    gateway.stop();
    await hass.stop();
    await new Promise((resolve) => server?.close(resolve));
  });
}

function isAllowedUser(from) {
  if (allowedUsers.size === 0) return true;
  const identities = typeof from === "string" ? [from] : [from?.id, from?.userId, from?.name, from?.userName];
  return identities.some((value) => value != null && allowedUsers.has(String(value)));
}

function extractCommand(value) {
  return String(value || "").match(/\/[\w-]+(?:@[\w-]+)?/)?.[0].split("@")[0] || "";
}

function summary() {
  return {
    connected: hass.client.connected,
    home: hass.config?.location_name,
    entities: hass.entities.list().length,
    devices: hass.registries.devices.size,
    areas: hass.registries.areas.size,
    floors: hass.registries.floors.size,
    labels: hass.registries.labels.size,
  };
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

function historyWindow(payload = {}, bridge) {
  const entityId = String(payload.entityId || "");
  if (!bridge.entities.get(entityId)) throw requestError(404, "Unknown entity");
  const hours = Math.min(168, Math.max(1, Number(payload.hours) || 24));
  const end = new Date();
  return { entityId, end, start: new Date(end.getTime() - hours * 60 * 60 * 1000) };
}

function send(response, status, body) {
  response.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
  response.end(body);
}

function mime(path) {
  return ({ ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" })[extname(path)] || "application/octet-stream";
}
