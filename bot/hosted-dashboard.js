import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DashboardHome } from "./dashboard-home.js";
import { HassExternalClient } from "./hass-external-client.js";
import { PixelMugStateChannel, PIXELMUG_WEBAPP_ACTIONS } from "./pixelmug-state-channel.js";

const prefix = "ha.external";
export async function createHostedDashboard({ bot, device, config, dataDir, configSync }) {
  const origin = new URL(config.baseUrl);
  if (origin.protocol !== "wss:" || origin.pathname !== "/" || origin.username || origin.password ||
      origin.search || origin.hash || !config.enrollmentKey) {
    throw new Error("Hosted Dashboard needs a WSS relay origin and enrollment key");
  }
  const relayOrigin = `wss://${origin.host}`;
  const apiOrigin = `https://${origin.host}`;
  const file = join(dataDir, "hosted-homes.json");
  await mkdir(dataDir, { recursive: true, mode: 0o700 });
  let stored;
  try {
    stored = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(stored)) throw new Error("Invalid hosted household store");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    stored = [];
  }
  const homes = new Map();
  const deviceHomes = new Map();
  let writes = Promise.resolve();
  let stopped = false;

  function mutate(operation) {
    const result = writes.then(operation);
    writes = result.catch(() => {});
    return result;
  }

  async function save(next) {
    await writeFile(`${file}.tmp`, JSON.stringify(next), { mode: 0o600 });
    await rename(`${file}.tmp`, file);
    stored = next;
  }

  async function addHome(binding) {
    validateBinding(binding);
    const handlers = new Map();
    const dashboard = new DashboardHome({
      transport: new HassExternalClient({ baseUrl: relayOrigin, token: binding.accessToken }),
      onStateChanged: event => channel.handleStateChanged("external", event),
      onNotification: data => channel.handleAutomationNotification("external", data),
    });
    const channel = await new PixelMugStateChannel({
      bot,
      device,
      configSync,
      homes: { external: dashboard },
      storagePath: join(dataDir, `subscriptions-${binding.homeId}.json`),
      claimDevice(deviceId) {
        if (!deviceId) throw requestError(409, "Cannot identify the PixelMug");
        const owner = deviceHomes.get(deviceId);
        if (owner && owner !== binding.homeId) throw requestError(409, "The PixelMug is already assigned to another household");
        deviceHomes.set(deviceId, binding.homeId);
      },
    }).load();
    for (const record of [...channel.records, ...channel.automationRoutes, ...channel.configTargets]) channel.claimDevice(record.deviceId);
    channel.registerConfigurationHandlers({
      register: (name, handler) => handlers.set(name, handler),
    }, "external");
    const home = { binding, dashboard, handlers, channel };
    homes.set(binding.userId, home);
    return home;
  }

  function connect(home) {
    if (!stopped && !home.removed && !home.connecting && !home.dashboard.connected) {
      home.connecting = home.dashboard.start().catch(() => {}).finally(() => { home.connecting = undefined; });
    }
    return home.connecting;
  }

  async function restore(home) {
    if (home.dashboard.connected || home.connecting || home.checking || home.revoked) return;
    home.checking = true;
    try {
      const result = await callRelay("/v1/households/status", home.binding.accessToken);
      if (result.online) connect(home);
    } catch (error) {
      if (error.code === 401) home.revoked = true;
    } finally {
      home.checking = false;
    }
  }

  for (const binding of stored) await addHome(binding);
  for (const home of homes.values()) void restore(home);
  const retry = setInterval(() => {
    for (const home of homes.values()) void restore(home);
  }, 15000).unref();

  async function callRelay(path, token, body) {
    let response;
    try {
      response = await fetch(apiOrigin + path, {
        method: body ? "POST" : "GET",
        redirect: "error",
        headers: {
          authorization: `Bearer ${token}`,
          ...(body && { "content-type": "application/json" }),
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
    } catch {
      throw requestError(503, "Unable to reach the Connector relay");
    }
    const value = await response.json().catch(() => ({}));
    if (!response.ok) throw requestError(response.status, value.error || "Connector relay request failed");
    return value;
  }

  async function status(home) {
    if (!home) return { bound: false };
    const { binding } = home;
    let relay;
    try { relay = await callRelay("/v1/households/status", binding.accessToken); }
    catch (error) {
      if (error.code !== 401) throw error;
      home.revoked = true;
      return { bound: true, homeId: binding.homeId, revoked: true };
    }
    home.online = relay.online;
    if (relay.online) void connect(home);
    return {
      bound: true,
      homeId: binding.homeId,
      online: relay.online,
      connected: home.dashboard.connected,
      serverUrl: relayOrigin,
      connectorToken: binding.connectorToken,
    };
  }

  bot.onWebAppRequest("ha.hosted.status", ctx => status(homes.get(privateUserId(ctx))));
  bot.onWebAppRequest("ha.hosted.redeem", async ctx => {
    const userId = privateUserId(ctx);
    const inviteCode = String(ctx.webAppData?.payload?.inviteCode ?? "").trim().toUpperCase();
    if (!/^[A-Z]{6}$/.test(inviteCode)) throw requestError(400, "Enter a six-letter invitation code");
    const home = await mutate(async () => {
      const current = homes.get(userId);
      if (current) return current;
      const value = await callRelay("/v1/invitations/redeem", config.enrollmentKey, { userId, inviteCode });
      const binding = { userId, homeId: value.homeId, accessToken: value.accessToken, connectorToken: value.connectorToken };
      validateBinding(binding);
      await save([...stored, binding]);
      return addHome(binding);
    });
    return status(home);
  });

  function publicHome(home) {
    const { binding, dashboard } = home;
    return { id: binding.homeId, kind: "relay", source: "external", name: binding.name || dashboard.config?.location_name || "Relay",
      lastUsedAt: binding.lastUsedAt, connected: dashboard.connected, authRequired: Boolean(home.revoked) };
  }

  function savedHome(ctx) {
    const home = homes.get(privateUserId(ctx));
    if (!home || home.binding.homeId !== ctx.webAppData?.payload?.id) throw requestError(404, "Saved Relay connection not found");
    return home;
  }

  function updateHome(ctx, update) {
    return mutate(async () => {
      const home = savedHome(ctx);
      const next = { ...home.binding, ...update };
      await save(stored.map(item => item.userId === next.userId ? next : item));
      home.binding = next;
      return home;
    });
  }

  bot.onWebAppRequest("ha.hosted.open", async ctx => {
    const home = await updateHome(ctx, { lastUsedAt: Date.now() });
    const { connected, online, revoked } = await status(home);
    return { ...publicHome(home), connected, online, revoked };
  });
  bot.onWebAppRequest("ha.hosted.rename", async ctx => publicHome(await updateHome(ctx, {
    name: String(ctx.webAppData?.payload?.name || "").trim().slice(0, 60),
  })));
  bot.onWebAppRequest("ha.hosted.remove", async ctx => {
    const home = await mutate(async () => {
      const saved = savedHome(ctx);
      await save(stored.filter(item => item.userId !== saved.binding.userId));
      saved.removed = true;
      homes.delete(saved.binding.userId);
      for (const [deviceId, homeId] of deviceHomes) if (homeId === saved.binding.homeId) deviceHomes.delete(deviceId);
      return saved;
    });
    await closeHome(home);
    await home.channel.removeSubscriptions().catch(error => console.warn("[ha-dashboard] Unable to clear subscriptions", error.message));
    return { removed: true };
  });

  for (const action of PIXELMUG_WEBAPP_ACTIONS) {
    const type = `${prefix}.${action}`;
    bot.onWebAppRequest(type, ctx => {
      const home = homes.get(privateUserId(ctx));
      if (!home) throw requestError(403, "Connect your household first");
      const requested = ctx.webAppData?.payload?.homeId;
      if (requested && requested !== home.binding.homeId) throw requestError(404, "Saved Relay connection not found");
      if (!ctx.webAppData?.sessionId) throw requestError(400, "HA WebApp request requires sessionId");
      return home.handlers.get(action)(ctx);
    });
  }

  return {
    list(ctx) {
      const home = homes.get(privateUserId(ctx));
      return home ? [publicHome(home)] : [];
    },
    async handleDeviceNotify(ctx) {
      const homeId = deviceHomes.get(String(ctx.from?.id ?? ""));
      if (!homeId) return;
      for (const home of homes.values()) {
        if (home.binding.homeId === homeId) return home.channel.handleDeviceNotify(ctx);
      }
    },
    async stop() {
      stopped = true;
      clearInterval(retry);
      await writes;
      await Promise.allSettled([...homes.values()].map(closeHome));
    },
  };
}

async function closeHome(home) {
  home.dashboard.stop();
  await home.connecting;
}

function validateBinding(binding) {
  if (!binding || !/^[0-9a-f-]{36}$/.test(binding.homeId) ||
      [binding.userId, binding.accessToken, binding.connectorToken].some(value => typeof value !== "string" || !value)) {
    throw new Error("Invalid hosted household credentials");
  }
}

function privateUserId(ctx) {
  if (ctx.chat?.type !== "private") throw requestError(403, "Open the official dashboard in a private chat");
  const raw = typeof ctx.from === "string" ? ctx.from : ctx.from?.id ?? ctx.from?.userId;
  if (raw == null || !String(raw).trim()) throw requestError(403, "Unable to identify the Bubble user");
  return String(raw);
}

function requestError(code, message) {
  return Object.assign(new Error(message), { code });
}
