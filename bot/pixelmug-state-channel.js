import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { boardEntities, boardFields, boardIconSlot, isBoardEntity, optionalBoardFields, sensorDisplayPrecision } from "./board-entities.js";
import { normalizeBoardShortName, pixelMugDeviceClass, pixelMugEntityName } from "../common/board-entity.js";
import { normalizeDashboardSettings } from "../common/display-settings.js";

const PROTOCOL = "HAD1";
const LOCK_STATES = new Set(["jammed", "locked", "locking", "open", "opening", "unlocked", "unlocking"]);
const ACK_EVENT = "pixelmug_notification_ack";
const MAX_PENDING_NOTIFICATIONS = 128;
const validSource = value => typeof value === "string" && /^(?:lan|external|lan-[0-9a-f]{12})$/.test(value);
export const PIXELMUG_WEBAPP_ACTIONS = [
  "pixelmug.config.get", "pixelmug.config.activate", "pixelmug.config.save", "pixelmug.config.status",
];

export class PixelMugStateChannel {
  constructor({ bot, device, homes, storagePath, claimDevice, configSync, logger = console }) {
    this.bot = bot;
    this.device = device;
    this.homes = homes;
    this.storagePath = storagePath;
    this.claimDevice = claimDevice;
    this.configSync = configSync;
    this.configTargets = [];
    this.logger = logger;
    this.records = [];
    this.automationRoutes = [];
    this.pendingNotifications = new Map();
    this.writeChain = Promise.resolve();
  }

  async load() {
    try {
      const value = JSON.parse(await readFile(this.storagePath, "utf8"));
      if (value?.version !== 2) throw channelError(400, "Unsupported saved dashboard configuration");
      this.records = Array.isArray(value?.subscriptions) ? value.subscriptions.filter(validRecord) : [];
      this.automationRoutes = Array.isArray(value?.automationRoutes)
        ? value.automationRoutes.filter(route => validRecord(route) && route.entityId.startsWith("automation."))
        : [];
      this.configTargets = Array.isArray(value.configTargets) ? value.configTargets.filter(target => target?.deviceId && target.chatId && validSource(target.source)) : [];
    } catch (error) {
      if (error?.code !== "ENOENT") this.logger.warn("[ha-dashboard] unable to load PixelMug subscriptions", error);
      this.records = [];
    }
    this.configSync?.channels.add(this);
    return this;
  }

  registerConfigurationHandlers(handlers, source) {
    handlers.register("pixelmug.config.get", ctx => {
      return this.readConfiguration(ctx, source);
    });
    handlers.register("pixelmug.config.activate", ctx => {
      return this.activateConfiguration(ctx, source);
    });
    handlers.register("pixelmug.config.save", async ctx => {
      const payload = ctx.webAppData?.payload || {};
      return this.saveConfiguration(ctx, source, payload);
    });
    handlers.register("pixelmug.config.status", async ctx => {
      const [mug] = await this.automationDevices(ctx);
      return this.configSync.status(deviceKey(mug), this, source, String(ctx.chat?.id || ""));
    });
  }

  async activateConfiguration(ctx, source) {
    const [mug] = await this.automationDevices(ctx);
    const chatId = String(ctx.chat?.id || "");
    const deviceId = deviceKey(mug);
    if (chatId && deviceId && !this.configSync.isActive(deviceId, this, { source, chatId })) {
      await this.persist(current => {
        const matches = item => item.source === source && item.chatId === chatId && item.deviceId === deviceId;
        const previous = current.configTargets.find(matches);
        this.claimDevice?.(deviceId);
        const updatedAt = this.configSync.nextActivation(deviceId);
        const target = { source, chatId, chatType: ctx.chat?.type || "private", deviceId, slot: Number(mug.slot || 1),
          settings: normalizeDashboardSettings(previous?.settings), updatedAt, reminderEpoch: updatedAt };
        return { ...current, configTargets: [...current.configTargets.filter(item => !matches(item)), target] };
      });
    }
    this.configSync.queue(deviceId);
    return this.readConfiguration(ctx, source);
  }

  async readConfiguration(ctx, source) {
    const home = this.homes[source];
    const devices = await this.automationDevices(ctx);
    const deviceId = deviceKey(devices[0]);
    const routes = this.automationRoutes.filter(route => route.chatId === String(ctx.chat?.id) && route.source === source);
    const automations = [...home.entityRegistry].filter(([id, entry]) => this.isPixelMugAutomation(source, id, entry)).map(([id]) => {
      const target = routes.find(route => route.entityId === id);
      return { entityId: id, name: home.getEntity(id).name || id, deviceId: target?.deviceId || "" };
    });
    const entities = boardEntities(home.listEntities());
    const candidates = new Map(entities.map(entity => [entity.entityId, entity]));
    const configured = this.forChat(ctx.chat, source);
    const previousEntities = configured.filter(record => !candidates.has(record.entityId)).map(record => ({
      entityId: record.entityId, domain: record.domain, name: record.displayName || record.entityId, deviceClass: record.deviceClass,
    }));
    return { connected: home.connected, entities, previousEntities,
      configured: configured.map(record => record.entityId),
      entityShortNames: Object.fromEntries(configured.map(record => [record.entityId, record.shortName || ""])),
      entityFields: Object.fromEntries(configured.filter(record => candidates.has(record.entityId)).map(record =>
        [record.entityId, candidates.get(record.entityId).optionalFields.filter(path => record.fieldPaths?.includes(path))])),
      automations, devices: publicDevices(devices),
      deviceId, ...this.configSync.status(deviceId, this, source, String(ctx.chat?.id || "")) };
  }

  async saveConfiguration(ctx, source, { settings, entities, automations, entityFields, entityShortNames }) {
    const devices = await this.automationDevices(ctx);
    const chatId = String(ctx.chat?.id || "");
    const chatType = ctx.chat?.type || "private";
    const deviceId = deviceKey(devices[0]);
    if (!chatId || !deviceId) throw channelError(409, "Bind a PixelMugS1 to this chat first");
    if (!settings || !Array.isArray(entities) || !Array.isArray(automations) ||
        [entityFields, entityShortNames].some(value => value !== undefined &&
          (!value || typeof value !== "object" || Array.isArray(value)))) {
      throw channelError(400, "Invalid dashboard configuration");
    }
    const matches = item => item.chatId === chatId && item.source === source;
    const seen = new Set();
    const routes = automations.map(item => {
      const { entityId, deviceId } = item || {};
      const target = devices.find(item => deviceKey(item) === deviceId);
      if (!target || seen.has(entityId) || !this.isPixelMugAutomation(source, entityId)) throw channelError(400, "Invalid PixelMug automation or receiving device");
      seen.add(entityId);
      return { chatId, chatType, source, entityId, deviceId, slot: Number(target.slot || 1) };
    });
    const affected = new Set([deviceId]);
    await this.persist(current => {
      const previous = new Map(current.records.filter(matches).map(record => [record.entityId, record]));
      const selected = [...new Set(entities)].map(entityId => {
        const entity = this.homes[source].getEntity(entityId);
        const saved = previous.get(entityId);
        const shortName = entityShortNames && Object.hasOwn(entityShortNames, entityId) ? entityShortNames[entityId] : saved?.shortName ?? "";
        if (typeof shortName !== "string" || normalizeBoardShortName(shortName) !== shortName) throw channelError(400, "Invalid PixelMug short name");
        const target = { chatId, chatType, source, entityId, deviceId, slot: Number(devices[0].slot || 1) };
        if (!isBoardEntity(entity)) {
          if (!saved) throw channelError(404, "Unknown PixelMug entity");
          return { ...saved, ...target, shortName };
        }
        const optional = optionalBoardFields(entity.domain);
        const chosen = entityFields === undefined ? saved?.fieldPaths ?? [] : entityFields[entityId] ?? [];
        if (!Array.isArray(chosen) || (entityFields !== undefined && chosen.some(path => !optional.includes(path)))) {
          throw channelError(400, "Invalid PixelMug display fields");
        }
        return { ...target, domain: entity.domain, displayName: pixelMugEntityName(entity), shortName,
          deviceClass: pixelMugDeviceClass(entity), fieldPaths: optional.filter(path => chosen.includes(path)) };
      });
      const otherRoutes = current.automationRoutes.filter(item => !matches(item));
      if (otherRoutes.some(route => route.source === source && seen.has(route.entityId))) throw channelError(409, "An automation is already configured in another chat");
      for (const item of current.records.filter(matches)) affected.add(item.deviceId);
      const records = [...current.records.filter(item => !matches(item)), ...selected];
      const active = this.configSync.isActive(deviceId, this, { source, chatId }) && this.configSync.target(deviceId);
      const updatedAt = this.configSync.nextActivation(deviceId);
      const target = { chatId, chatType, source, deviceId, slot: Number(devices[0].slot || 1),
        settings: normalizeDashboardSettings(settings), updatedAt, reminderEpoch: active ? active.reminderEpoch ?? active.updatedAt : updatedAt };
      this.configSync.snapshot(deviceId, { channel: this, records }, target);
      this.claimDevice?.(deviceId);
      const secondaryTargets = [];
      for (const route of routes) {
        this.claimDevice?.(route.deviceId);
        if (affected.has(route.deviceId) || this.configSync.target(route.deviceId)) continue;
        affected.add(route.deviceId);
        const activation = this.configSync.nextActivation(route.deviceId);
        secondaryTargets.push({ chatId, chatType, source, deviceId: route.deviceId, slot: route.slot,
          settings: normalizeDashboardSettings(), updatedAt: activation, reminderEpoch: activation });
      }
      return { records, automationRoutes: [...otherRoutes, ...routes], configTargets: [
        ...current.configTargets.filter(item => !(matches(item) && item.deviceId === deviceId)), target, ...secondaryTargets,
      ] };
    });
    for (const id of affected) this.configSync.queue(id);
    return this.readConfiguration(ctx, source);
  }

  isPixelMugAutomation(source, entityId, entry = this.homes[source]?.entityRegistry.get(entityId)) {
    const home = this.homes[source];
    return typeof entityId === "string" && entityId.startsWith("automation.") &&
      home?.getEntity(entityId)?.domain === "automation" && (entry?.labels || []).some(labelId =>
      home.labelRegistry.get(labelId)?.name?.trim().toLowerCase() === "pixelmug");
  }

  async automationDevices(ctx) {
    return (await this.bot.getBoundDevices(ctx))
      .filter(device => isPixelMug(device, this.device) && deviceKey(device));
  }

  async handleAutomationNotification(source, data) {
    const entityId = data?.automation_entity_id;
    const notificationId = data?.notification_id;
    if (typeof notificationId !== "string" || !notificationId.trim() || notificationId.length > 128 ||
        !this.isPixelMugAutomation(source, entityId)) return;
    const requiresAck = data.requires_ack !== false;
    const now = Date.now();
    const ttlSeconds = Number(data.ttl_seconds ?? 30);
    if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) return;
    const expiresAt = now + Math.min(300, ttlSeconds) * 1000;
    for (const [id, pending] of this.pendingNotifications) {
      if (pending.expiresAt <= now) this.pendingNotifications.delete(id);
    }
    const routes = this.automationRoutes.filter(route => route.source === source && route.entityId === entityId);
    const title = [...String(data.title || "Reminder").replace(/[\u0000-\u001f]/g, " ").trim()].slice(0, 36);
    for (const route of routes) {
      const devices = await this.bot.getBoundDevices({ chat: { id: route.chatId, type: route.chatType } });
      if (!this.automationRoutes.includes(route) || !this.isPixelMugAutomation(source, entityId) || !devices.some(device =>
        isPixelMug(device, this.device) && deviceKey(device) === route.deviceId && Number(device.slot || 1) === route.slot)) continue;
      const scope = this.configSync.reminderScope(route.deviceId, this, route);
      if (!scope) continue;
      if (requiresAck && (this.pendingNotifications.size >= MAX_PENDING_NOTIFICATIONS ||
        [...this.pendingNotifications.values()].some(pending => pending.source === source &&
          pending.scope === scope && pending.entityId === entityId && pending.deviceId === route.deviceId && pending.notificationId === notificationId))) continue;
      const remaining = Math.floor(expiresAt - Date.now());
      if (remaining <= 0) continue;
      const id = randomUUID();
      if (requiresAck) this.pendingNotifications.set(id, { ...route, route, notificationId, expiresAt, scope });
      try {
        const parts = [...title];
        const message = () => encode(requiresAck ? "NOTIFY" : "NOTICE", JSON.stringify({ id, scope, title: parts.join(""), ttl: remaining, sound: data.sound !== false }));
        while (Buffer.byteLength(message(), "utf8") > 256) parts.pop();
        await this.push(route, message());
      } catch (error) {
        this.pendingNotifications.delete(id);
        this.logger.warn("[ha-dashboard] PixelMug notification delivery rejected", error);
      }
    }
  }

  async acknowledgeNotification(deviceId, id) {
    const pending = this.pendingNotifications.get(id);
    if (!pending || pending.deviceId !== deviceId || !this.automationRoutes.includes(pending.route) ||
        this.configSync.reminderScope(deviceId, this, pending) !== pending.scope ||
        !this.isPixelMugAutomation(pending.source, pending.entityId) ||
        pending.expiresAt <= Date.now() ||
        pending.confirmed || pending.acknowledging) return;
    pending.acknowledging = true;
    try {
      await this.homes[pending.source].fireEvent(ACK_EVENT, {
        automation_entity_id: pending.entityId,
        notification_id: pending.notificationId,
      });
      pending.confirmed = true;
    } finally {
      pending.acknowledging = false;
    }
  }

  async handleStateChanged(source, event) {
    const entityId = String(event?.entityId || event?.entity?.entityId || "");
    const records = this.records.filter(item => item.source === source && item.entityId === entityId && this.configSync.isActive(item.deviceId, this, item));
    if (!records.length) return;
    const config = this.homes[source].config;
    await Promise.allSettled(records.map(record => {
      const previous = stateMessage(record, event?.oldState, config);
      const current = stateMessage(record, event?.entity ?? event?.newState, config);
      if (previous !== current) return this.push(record, current);
    }));
  }

  async handleDeviceNotify(ctx) {
    const deviceId = String(ctx.from?.id || "");
    if (!deviceId) return;
    for (const event of this.device.parseNotify(ctx.tal?.notify || [])) {
      if (event.name !== "mpyVmEvent") continue;
      const request = parseRequest(event.params?.value);
      if (!request) continue;
      if (request.type === "ACK") {
        await this.acknowledgeNotification(deviceId, request.id);
        continue;
      }
      if (request.type !== "GET") continue;
      const target = this.configSync.target(deviceId);
      if (!target || !this.configTargets.includes(target)) continue;
      let requested = request;
      if (request.revision) {
        const { revision, items } = this.configSync.snapshot(deviceId);
        if (request.revision !== revision) continue;
        requested = items[request.index];
        if (!requested) continue;
      }
      const record = this.records.find(item => item.deviceId === deviceId && item.chatId === target.chatId &&
        item.source === target.source && item.source === requested.source && item.entityId === requested.entityId);
      if (record) await this.pushCurrent(record);
    }
  }

  forChat(chat, source) {
    const chatId = String(chat?.id || "");
    return this.records.filter((item) => item.chatId === chatId && item.source === source);
  }

  async removeSubscriptions() {
    const targets = this.configTargets;
    await this.persist(() => ({ records: [], automationRoutes: [], configTargets: [] }));
    this.configSync?.removeChannel(this, targets);
  }

  async pushCurrent(record) {
    const home = this.homes[record.source];
    await this.push(record, stateMessage(record, home?.getEntity(record.entityId), home?.config));
  }

  async push(record, message) {
    if (Buffer.byteLength(message, "utf8") > 256) throw new Error("PixelMug state message exceeds 256 UTF-8 bytes");
    await this.bot.callDeviceAsync(
      { id: record.chatId, type: record.chatType },
      this.device,
      this.device.rpc.pushMessage({ message }),
      { slot: record.slot },
    );
  }

  persist(update) {
    this.writeChain = this.writeChain.catch(() => {}).then(async () => {
      const current = { records: this.records, automationRoutes: this.automationRoutes, configTargets: this.configTargets };
      const next = update(current);
      const body = `${JSON.stringify({ version: 2, subscriptions: next.records, automationRoutes: next.automationRoutes, configTargets: next.configTargets }, null, 2)}\n`;
      await mkdir(dirname(this.storagePath), { recursive: true });
      const temporary = `${this.storagePath}.tmp`;
      await writeFile(temporary, body, "utf8");
      await rename(temporary, this.storagePath);
      Object.assign(this, next);
    });
    return this.writeChain;
  }
}

export function binaryState(value) {
  const state = String(value?.state ?? value ?? "").toLowerCase();
  return state === "on" ? "ON" : state === "off" ? "OFF" : "";
}

export function sensorState(value) {
  const state = value?.state ?? value;
  if (state == null || state === "") return "";
  const stateName = String(state).toLowerCase();
  if (stateName === "unknown" || stateName === "unavailable") return stateName.toUpperCase();
  const attributes = value?.attributes || {};
  const precision = Number(sensorDisplayPrecision(value?.registry) ?? attributes.suggested_display_precision ?? NaN);
  const numeric = Number(state);
  const display = Number.isInteger(precision) && precision >= 0 && precision <= 100 && Number.isFinite(numeric)
    ? numeric.toFixed(precision) : String(state);
  const unit = attributes.unit_of_measurement ?? "";
  return `${display}${unit}`.replace(/[|\r\n]/g, "/").slice(0, 64);
}

export function pixelMugState(entityId, value, format) {
  const domain = String(entityId || "").split(".", 1)[0];
  if (domain === "switch") return binaryState(value);
  if (format === "measurement" || (format === undefined && domain === "sensor")) return sensorState(value);
  if (domain === "lock") {
    const state = String(value?.state ?? value ?? "").toLowerCase();
    return LOCK_STATES.has(state) ? state.toUpperCase() : "";
  }
  const state = value?.state ?? value;
  if (!["string", "number", "boolean"].includes(typeof state)) return "";
  return [...String(state).replace(/[|\u0000-\u001f]/g, " ").trim()].slice(0, 24).join("");
}

function stateMessage(record, value, config) {
  const { source, entityId, fieldPaths = [] } = record;
  const state = value?.state ?? value;
  const domain = entityId.split(".", 1)[0];
  const deviceClass = pixelMugDeviceClass(value) || record.deviceClass;
  const main = pixelMugState(entityId, value) || "--";
  const unavailable = ["unknown", "unavailable"].includes(state);
  const lines = boardFields(domain)
    .map(field => {
      const primary = field.path === "state";
      if ((!primary && (unavailable || (!field.alwaysShow && !fieldPaths.includes(field.path)))) ||
          (field.whenState && field.whenState !== state)) return "";
      const raw = primary ? state : value?.attributes?.[field.path.slice("attributes.".length)];
      const byClass = field.valueMapByDeviceClass?.[deviceClass];
      const key = ["string", "number", "boolean"].includes(typeof raw) ? String(raw) : undefined;
      const mapped = key === undefined ? undefined : mapValue(byClass, key) ?? mapValue(field.valueMap, key);
      const text = mapped ?? formatBoardValue(field, raw, entityId, value, config, primary);
      return text && field.prefix ? `${field.prefix} ${text}` : text;
    }).filter(Boolean);

  const firstLine = lines[0] ?? main;
  const icon = `|@icon=${boardIconSlot(domain, deviceClass, state)}`;
  const budget = 256 - Buffer.byteLength(icon, "utf8");
  const header = encode("STATE", source, entityId);
  let message = header;
  for (const line of [firstLine, ...lines.slice(1)]) {
    let text = "";
    for (const char of line.replace(/[|\u0000-\u001f]/g, " ")) {
      if (Buffer.byteLength(`${message}|${text}${char}`, "utf8") > budget) break;
      text += char;
    }
    if (text || message === header) message += `|${text}`;
  }
  return message + icon;
}

function mapValue(map, key) {
  return map && Object.hasOwn(map, key) && typeof map[key] === "string" ? map[key] : undefined;
}

function formatBoardValue(field, raw, entityId, value, config, primary) {
  const plain = ["string", "number", "boolean"].includes(typeof raw) ? String(raw) : "";
  if (primary && (!field.format || field.format === "measurement")) {
    const text = pixelMugState(entityId, value, field.format ?? null) || plain || "--";
    return field.format === "measurement" ? text : text.toUpperCase();
  }
  if (!field.format) return plain;
  const number = typeof raw === "number" || (typeof raw === "string" && raw.trim()) ? Number(raw) : NaN;
  if (!Number.isFinite(number)) return "";
  switch (field.format) {
    case "brightnessPercent": return `${Math.round(number * 100 / 255)}%`;
    case "percent": return `${Math.round(number)}%`;
    case "kelvin": return `${number}K`;
    case "temperature": {
      const entityUnit = field.unitAttribute ? value?.attributes?.[field.unitAttribute] : undefined;
      const unit = entityUnit ?? config?.unit_system?.temperature ?? "";
      return `${number}${String(unit).replace(/^°/, "")}`;
    }
    default: return String(number);
  }
}

export function parseRequest(value) {
  const parts = String(value || "").split("|");
  if (parts[0] !== PROTOCOL) return undefined;
  if (parts[1] === "SYNC" && parts.length === 2) return { type: "SYNC" };
  if (["SYNC", "CFGACK"].includes(parts[1]) && parts.length === 3 && /^[0-9a-f]{24}$/.test(parts[2])) {
    return { type: parts[1], revision: parts[2] };
  }
  if (parts[1] === "ACK" && parts.length === 3 && /^[0-9a-f-]{36}$/.test(parts[2])) {
    return { type: "ACK", id: parts[2] };
  }
  if (parts[1] === "GET" && parts.length === 4 && /^[0-9a-f]{24}$/.test(parts[2]) && /^\d{1,5}$/.test(parts[3])) {
    return { type: "GET", revision: parts[2], index: Number(parts[3]) };
  }
  if (parts[1] === "GET" && parts.length === 4 && validSource(parts[2]) && parts[3]) {
    return { type: "GET", source: parts[2], entityId: parts[3] };
  }
  return undefined;
}

function encode(type, ...values) {
  return [PROTOCOL, type, ...values].join("|");
}

function validRecord(value) {
  return value && value.chatId && value.deviceId && value.entityId && validSource(value.source);
}

function deviceKey(device) {
  return String(device?.deviceId || device?.id || device?.sn || device?.slotId || "");
}

function publicDevices(devices) {
  return devices.map(device => ({
    id: deviceKey(device),
    name: device.name || device.deviceName || `PixelMug #${device.slot || 1}`,
  }));
}

function isPixelMug(device, sdk) {
  return device?.talId === sdk.talId || device?.deviceTalId === sdk.talId || (device?.compatible || []).includes(sdk.talId);
}

function channelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
