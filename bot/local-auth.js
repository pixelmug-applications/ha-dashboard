import { createHash, randomBytes } from "node:crypto";
import { lookup } from "node:dns/promises";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { BlockList, isIPv4 } from "node:net";
import { dirname } from "node:path";
import { Auth, createConnection, createSocket, ERR_CANNOT_CONNECT, ERR_INVALID_AUTH } from "home-assistant-js-websocket";
import { discoverHomeAssistants, isPrivateIPv4, lanInterfaces } from "./lan-discovery.js";
import { botText, localeFromContext } from "./i18n.js";

const LOGIN_TTL = 5 * 60_000;
const CALLBACK_PATH = "/ha/local/callback";
const localIPv6 = new BlockList();
localIPv6.addSubnet("fc00::", 7, "ipv6");
localIPv6.addSubnet("fe80::", 10, "ipv6");
localIPv6.addAddress("::1", "ipv6");

export async function registerLocalAuth({ bot, storagePath, webAppUrl, connect, disconnect, checkOrigin = verifyHomeAssistant }) {
  let bindings = await readBindings(storagePath);
  let writes = Promise.resolve();
  const connections = new Map();
  let pending;
  let authorizationResult;
  let loginError;
  let server;
  let scan;
  let stopped = false;

  function privateUser(ctx) {
    const userId = typeof ctx.from === "string" ? ctx.from : ctx.from?.id ?? ctx.from?.userId;
    if (ctx.chat?.type !== "private" || !userId) {
      throw requestError(403, "Open /ha in an authorized private chat to set up Home Assistant.");
    }
    if (bindings.length && bindings[0].userId !== String(userId)) throw requestError(403, "This Bot is linked to another Bubble user.");
    return String(userId);
  }

  function publicHome(binding) {
    const connection = connections.get(binding.id);
    const error = connection?.error || connection?.home?.authorizationError;
    return {
      id: binding.id, kind: "lan", source: binding.source, name: binding.name || connection?.home?.config?.location_name || "Home Assistant",
      baseUrl: binding.baseUrl, lastUsedAt: binding.lastUsedAt,
      connected: Boolean(connection?.home?.connected),
      connecting: Boolean(connection?.activation), authRequired: binding.authRequired === true || Boolean(error?.authRequired),
      error: error?.message,
    };
  }

  function save(update) {
    const operation = writes.then(async () => {
      const next = update(bindings);
      await mkdir(dirname(storagePath), { recursive: true, mode: 0o700 });
      await writeFile(`${storagePath}.tmp`, JSON.stringify(next), { mode: 0o600 });
      await rename(`${storagePath}.tmp`, storagePath);
      bindings = next;
    });
    writes = operation.catch(() => {});
    return operation;
  }

  function find(id) {
    const binding = bindings.find(item => item.id === id);
    if (!binding) throw requestError(404, "This saved Home Assistant connection was not found.");
    return binding;
  }

  function activate(binding, initialToken) {
    if (stopped || binding.authRequired) return;
    const connection = connections.get(binding.id) || {};
    connections.set(binding.id, connection);
    if (connection.activation) return connection.activation;
    if (!initialToken && connection.home?.connected) return;
    if (initialToken) connection.home = undefined;
    connection.error = undefined;
    connection.activation = Promise.resolve().then(async () => {
      try {
        connection.home = await connect(binding, initialToken);
      } catch (error) {
        connection.error = error;
      }
    }).finally(() => { connection.activation = undefined; });
    return connection.activation;
  }

  function list(ctx) {
    const userId = privateUser(ctx);
    return { homes: bindings.map(publicHome), error: loginError?.userId === userId ? loginError.message : undefined };
  }

  bot.onWebAppRequest("ha.local.open", async ctx => {
    privateUser(ctx);
    const id = ctx.webAppData?.payload?.id;
    find(id);
    await save(current => {
      find(id);
      return current.map(item => item.id === id ? { ...item, lastUsedAt: Date.now() } : item);
    });
    const binding = find(id);
    if (!publicHome(binding).authRequired) void activate(binding);
    return publicHome(binding);
  });

  bot.onWebAppRequest("ha.local.rename", async ctx => {
    privateUser(ctx);
    const { id, name } = ctx.webAppData?.payload || {};
    await save(current => {
      find(id);
      return current.map(item => item.id === id ? { ...item, name: cleanName(name) } : item);
    });
    return publicHome(find(id));
  });

  bot.onWebAppRequest("ha.local.remove", async ctx => {
    privateUser(ctx);
    const { id } = ctx.webAppData?.payload || {};
    if (pending?.id === id) throw requestError(409, "Finish or cancel the sign-in before removing this connection.");
    const binding = find(id);
    await save(current => current.filter(item => item.id !== id));
    const connection = connections.get(id);
    await connection?.activation;
    connections.delete(id);
    await disconnect?.(binding, { remove: true });
    return { removed: true };
  });

  bot.onWebAppRequest("ha.local.status", ctx => {
    const userId = privateUser(ctx);
    const { id } = ctx.webAppData?.payload || {};
    if (id) return publicHome(find(id));
    const login = pending?.userId === userId && (pending.processing || pending.expiresAt > Date.now()) ? pending : undefined;
    const outcome = authorizationResult?.userId === userId ? authorizationResult : {};
    const { attemptId, homeId, manage, error } = outcome;
    return { ...list(ctx), pending: Boolean(login), authorizeUrl: login?.processing ? undefined : login?.authorizeUrl,
      authorization: attemptId ? { attemptId, homeId, manage, error } : undefined };
  });

  async function callback(req, res) {
    const url = new URL(req.url, "http://localhost");
    if (req.method !== "GET" || url.pathname !== CALLBACK_PATH || !pending?.callback || req.headers.host !== pending.callback.host) {
      return reply(res, 404, "Page not found.");
    }
    const attempt = pending;
    const browserMode = url.searchParams.get("browser") === "1";
    if (attempt.processing || attempt.expiresAt <= Date.now() || url.searchParams.get("state") !== attempt.state) {
      return reply(res, 400, botText(attempt.locale, "linkExpired"));
    }
    attempt.processing = true;
    clearTimeout(attempt.timer);
    try {
      const code = url.searchParams.get("code");
      if (!code) throw new Error("Home Assistant authorization was cancelled. Start again in Bubble.");
      const token = await requestToken(attempt, {
        grant_type: "authorization_code", code, code_verifier: attempt.verifier,
        redirect_uri: (browserMode ? attempt.browserCallback : attempt.callback).href,
      });
      if (!token.refresh_token) throw new Error("Home Assistant did not return a refresh token.");
      if (stopped) return reply(res, 503, botText(attempt.locale, "botStopped"));
      const next = { id: attempt.id, source: attempt.source, name: attempt.name, userId: attempt.userId,
        baseUrl: attempt.baseUrl, clientId: attempt.clientId, refreshToken: token.refresh_token,
        lastUsedAt: attempt.keepManagement ? attempt.lastUsedAt : Date.now() };
      await save(current => [...current.filter(item => item.id !== next.id), next]);
      await connections.get(next.id)?.activation;
      void activate(next, token);
      authorizationResult = { userId: attempt.userId, attemptId: attempt.attemptId, homeId: next.id, manage: attempt.keepManagement };
      if (browserMode) {
        reply(res, 200, botText(attempt.locale, "authorized"));
      } else {
        redirectToPanel(res, webAppUrl, attempt.keepManagement ? { ha_manage: next.id } : { ha_resume: next.id });
      }
    } catch (error) {
      loginError = { userId: attempt.userId, message: error.message };
      authorizationResult = { userId: attempt.userId, attemptId: attempt.attemptId, error: error.message };
      if (browserMode) reply(res, 400, botText(attempt.locale, "signInFailed"));
      else redirectToPanel(res, webAppUrl, { ha_login_error: "1" });
    } finally {
      pending = undefined;
      clearTimeout(attempt.timer);
      closeServer();
    }
  }

  function closeServer() {
    const listener = server;
    server = undefined;
    listener?.close();
  }

  bot.onWebAppRequest("ha.local.discover", async ctx => {
    privateUser(ctx);
    scan ??= (async () => findReachableHomes(await discoverHomeAssistants(), bindings, checkOrigin))()
      .finally(() => { scan = undefined; });
    return { servers: await scan };
  });

  bot.onWebAppRequest("ha.local.checkAddress", async ctx => {
    privateUser(ctx);
    const { baseUrl } = await localHomeUrl(ctx.webAppData?.payload?.baseUrl);
    await checkOrigin(baseUrl);
    return { baseUrl };
  });

  bot.onWebAppRequest("ha.local.begin", async ctx => {
    const userId = privateUser(ctx);
    if (pending) {
      if (pending.userId !== userId || pending.processing || !pending.authorizeUrl) throw requestError(409, "A sign-in is already in progress.");
      clearTimeout(pending.timer);
      closeServer();
      pending = undefined;
    }
    const { id, baseUrl: value, name, manage } = ctx.webAppData?.payload || {};
    const existing = id ? find(id) : undefined;
    const suffix = randomBytes(6).toString("hex");
    const attempt = { userId, locale: localeFromContext(ctx), attemptId: randomBytes(12).toString("hex"), expiresAt: Date.now() + LOGIN_TTL, id: existing?.id || `local-${suffix}`,
      source: existing?.source || `lan-${suffix}`, name: cleanName(name), keepManagement: Boolean(existing && manage), lastUsedAt: existing?.lastUsedAt };
    pending = attempt;
    loginError = undefined;
    try {
      const { baseUrl, addresses } = await localHomeUrl(value);
      if (bindings.some(item => item.baseUrl === baseUrl && item.id !== attempt.id)) throw requestError(409, "This address is already saved. Open the saved connection.");
      await checkOrigin(baseUrl);
      const addressChanged = existing && baseUrl !== existing.baseUrl;
      if (addressChanged) attempt.source = `lan-${suffix}`;
      attempt.baseUrl = baseUrl;
      const host = selectCallbackHost(webAppUrl, addresses);
      const listener = createServer((req, res) => void callback(req, res).catch(() => {
        reply(res, 400, "Invalid login callback.");
      }));
      server = listener;
      listener.requestTimeout = 10_000;
      listener.headersTimeout = 5000;
      await new Promise((resolve, reject) => {
        listener.once("error", reject);
        listener.listen(0, host, resolve);
      });
      attempt.callback = new URL(`http://${host}:${listener.address().port}${CALLBACK_PATH}`);
      attempt.browserCallback = new URL(attempt.callback);
      attempt.browserCallback.searchParams.set("browser", "1");
      attempt.clientId = `${attempt.callback.origin}/`;
      attempt.state = randomBytes(32).toString("base64url");
      attempt.verifier = randomBytes(32).toString("base64url");
      attempt.timer = setTimeout(() => {
        authorizationResult = { userId, attemptId: attempt.attemptId, error: "The sign-in link expired. Please try again." };
        pending = undefined;
        closeServer();
      }, LOGIN_TTL);
      const authorize = new URL("/auth/authorize", baseUrl);
      authorize.search = new URLSearchParams({
        client_id: attempt.clientId, redirect_uri: attempt.callback.href, response_type: "code", state: attempt.state,
        code_challenge: createHash("sha256").update(attempt.verifier).digest("base64url"), code_challenge_method: "S256",
      });
      const authorizeUrl = authorize.href;
      authorize.searchParams.set("redirect_uri", attempt.browserCallback.href);
      let home;
      if (addressChanged && attempt.keepManagement) {
        const updated = { id: attempt.id, source: attempt.source, name: attempt.name, userId,
          baseUrl, lastUsedAt: attempt.lastUsedAt, authRequired: true };
        await save(current => current.map(item => item.id === existing.id ? updated : item));
        const previous = connections.get(existing.id);
        connections.delete(existing.id);
        await previous?.activation;
        await disconnect?.(existing, { remove: true });
        home = publicHome(updated);
      }
      attempt.authorizeUrl = authorizeUrl;
      return { authorizeUrl, browserAuthorizeUrl: authorize.href, attemptId: attempt.attemptId, home };
    } catch (error) {
      clearTimeout(attempt.timer);
      pending = undefined;
      closeServer();
      throw error;
    }
  });
  bot.onWebAppRequest("ha.local.cancel", ctx => {
    const userId = privateUser(ctx);
    if (pending?.userId === userId && pending.authorizeUrl && !pending.processing) {
      clearTimeout(pending.timer);
      pending = undefined;
      closeServer();
    }
    return list(ctx);
  });

  return {
    list,
    requireHome(ctx, id) { privateUser(ctx); return find(id); },
    start() { for (const binding of bindings) void activate(binding); },
    async stop() {
      stopped = true;
      clearTimeout(pending?.timer);
      closeServer();
      await writes;
      await Promise.allSettled([...connections.values()].map(item => item.activation));
    },
  };
}

export async function findReachableHomes(discovered, bindings = [], checkOrigin = verifyHomeAssistant, resolveOrigin = localHomeUrl) {
  const knownHost = { name: "Home Assistant", url: "http://homeassistant.local" };
  const candidates = [...discovered.slice(0, 16), knownHost];
  const checks = new Map();
  function verify(value) {
    if (!value) return;
    if (!checks.has(value)) checks.set(value, (async () => {
      try {
        const address = await resolveOrigin(value);
        await checkOrigin(address.baseUrl);
        return address;
      } catch { return undefined; }
    })());
    return checks.get(value);
  }

  const matches = await Promise.all(candidates.map(async ({ name, url, fallbackUrl }) => {
    const [main, alternate] = await Promise.all([verify(url), verify(fallbackUrl)]);
    const saved = [main, alternate].find(address => address && bindings.some(binding => binding.baseUrl === address.baseUrl));
    const address = saved || main || alternate;
    return address && { name: bindings.find(binding => binding.baseUrl === address.baseUrl)?.name || name, url: address.baseUrl, addresses: address.addresses };
  }));
  const reachable = matches.slice(0, -1).filter(Boolean);
  const defaultHost = matches.at(-1);
  // The default hostname is an additional discovery result, never a silent replacement for a household.
  if (defaultHost && !reachable.some(item => item.addresses.some(address => defaultHost.addresses.includes(address)) && new URL(item.url).port === "" && item.url.startsWith("http:"))) {
    reachable.push(defaultHost);
  }
  return [...new Map(reachable.map(({ name, url }) => [url, { name, url }])).values()];
}

export async function verifyHomeAssistant(baseUrl) {
  let providers;
  try {
    const response = await fetch(new URL("/auth/providers", baseUrl), {
      redirect: "error", signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const data = await response.json();
      providers = Array.isArray(data) ? data : data?.providers;
    }
  } catch {
    throw requestError(503, `Ha-dashboard Bot could not reach Home Assistant at ${baseUrl}. Check the address and port.`);
  }
  if (!Array.isArray(providers) || !providers.some(provider => typeof provider?.type === "string")) {
    throw requestError(400, `No Home Assistant sign-in service responded at ${baseUrl}. Check the address and port.`);
  }
}

export class LocalOAuthAuth extends Auth {
  constructor(binding, initialToken) {
    super(oauthData(binding, initialToken));
    this.binding = binding;
  }

  async refreshAccessToken() {
    const binding = this.binding;
    const token = await requestToken(binding, { grant_type: "refresh_token", refresh_token: binding.refreshToken });
    this.data = oauthData(binding, token);
  }

  connect() {
    return createConnection({ auth: this, createSocket: options => this.openSocket(options) })
      .catch(error => {
        if (error === ERR_CANNOT_CONNECT) throw new Error("Ha-dashboard Bot could not connect to Home Assistant. Check the address and port.");
        throw this.authorizationError || error;
      });
  }

  async openSocket(options) {
    await localHomeUrl(this.binding.baseUrl);
    try {
      if (!this.accessToken || Date.now() + 30_000 >= this.data.expires) await this.refreshAccessToken();
      try {
        return await createSocket(options);
      } catch (error) {
        if (error !== ERR_INVALID_AUTH) throw error;
        // A saved access token can be invalidated before its advertised expiry.
        await this.refreshAccessToken();
        return await createSocket(options);
      }
    } catch (error) {
      if (error === ERR_INVALID_AUTH || error?.authRequired) {
        this.authorizationError = authorizationExpired();
        throw ERR_INVALID_AUTH; // The official client's reconnect loop stops on this code.
      }
      throw error;
    }
  }
}

function oauthData(binding, token) {
  const expiresIn = Number(token?.expires_in || 0);
  return {
    hassUrl: binding.baseUrl, clientId: binding.clientId, refresh_token: binding.refreshToken,
    access_token: token?.access_token || "", expires_in: expiresIn, expires: Date.now() + expiresIn * 1000,
  };
}

function authorizationExpired() {
  return Object.assign(new Error("Home Assistant authorization expired or was revoked. Sign in again."), { authRequired: true });
}

async function requestToken({ baseUrl, clientId }, fields) {
  const response = await fetch(new URL("/auth/token", baseUrl), {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: clientId, ...fields }),
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  }).catch(() => { throw new Error("Ha-dashboard Bot could not reach Home Assistant's authorization endpoint."); });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.access_token) {
    if (result.error === "invalid_grant") {
      throw authorizationExpired();
    }
    throw new Error(`Home Assistant authorization failed (HTTP ${response.status}).`);
  }
  return result;
}

export async function localHomeUrl(value) {
  try {
    const url = new URL(String(value ?? "").trim());
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw new Error();
    const resolved = isIPv4(url.hostname)
      ? [{ address: url.hostname, family: 4 }]
      : await lookup(url.hostname, { all: true });
    const addresses = resolved.filter(item => item.family === 4).map(item => item.address);
    if (!addresses.length || !addresses.every(address => isPrivateIPv4(address) || address === "127.0.0.1") ||
        resolved.some(({ address, family }) => family === 6 && !localIPv6.check(address.split("%")[0], "ipv6"))) throw new Error();
    return { baseUrl: url.origin, addresses };
  } catch {
    throw requestError(400, "Enter a reachable local Home Assistant URL, such as http://192.168.0.104:8123.");
  }
}

function selectCallbackHost(webAppUrl, addresses) {
  const interfaces = lanInterfaces();
  const webHost = new URL(webAppUrl).hostname;
  const studioHost = interfaces.find(item => item.address === webHost);
  const number = ip => ip.split(".").reduce((n, octet) => (n << 8) | Number(octet), 0);
  const matching = interfaces.find(({ address, netmask }) => addresses.some(ip =>
    (number(ip) & number(netmask)) === (number(address) & number(netmask))));
  const host = matching?.address || studioHost?.address || interfaces[0]?.address;
  if (!host) {
    throw requestError(503, "The HA Dashboard Bot needs a LAN IPv4 address reachable from the phone. Connect the Studio computer and phone to the same local network.");
  }
  return host;
}

function cleanName(value) {
  return String(value || "").trim().slice(0, 60);
}

async function readBindings(path) {
  try {
    const value = JSON.parse(await readFile(path, "utf8"));
    const bindings = Array.isArray(value) ? value : [{ ...value, id: "local-legacy", source: "lan" }];
    for (const binding of bindings) {
      const requiresAuth = binding?.authRequired === true && binding.clientId === undefined && binding.refreshToken === undefined;
      const hasAuthorization = [binding?.clientId, binding?.refreshToken].every(field => typeof field === "string" && field);
      if ([binding?.userId, binding?.baseUrl].some(field => typeof field !== "string" || !field) || (!requiresAuth && !hasAuthorization) ||
        !/^local-(?:legacy|[0-9a-f]{12})$/.test(binding.id) || !/^(?:lan|lan-[0-9a-f]{12})$/.test(binding.source)) {
        throw new Error("Invalid saved Home Assistant authorization.");
      }
    }
    return bindings;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function requestError(code, message) {
  return Object.assign(new Error(message), { code });
}

function reply(res, status, message) {
  res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  res.end(message);
}

function redirectToPanel(res, webAppUrl, params) {
  const target = new URL(webAppUrl);
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value);
  res.writeHead(303, { Location: target.href, "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" });
  res.end();
}
