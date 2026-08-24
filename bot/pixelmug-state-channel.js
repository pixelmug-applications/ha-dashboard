import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const PROTOCOL = "HAD1";
const SUPPORTED_DOMAINS = new Set(["switch", "lock"]);
const LOCK_STATES = new Set(["jammed", "locked", "locking", "open", "opening", "unlocked", "unlocking"]);

export class PixelMugStateChannel {
  constructor({ bot, device, bridges, storagePath, logger = console }) {
    this.bot = bot;
    this.device = device;
    this.bridges = bridges;
    this.storagePath = storagePath;
    this.logger = logger;
    this.records = [];
    this.writeChain = Promise.resolve();
  }

  async load() {
    try {
      const value = JSON.parse(await readFile(this.storagePath, "utf8"));
      this.records = Array.isArray(value?.subscriptions) ? value.subscriptions.filter(validRecord) : [];
    } catch (error) {
      if (error?.code !== "ENOENT") this.logger.warn("[ha-dashboard] unable to load PixelMug subscriptions", error);
      this.records = [];
    }
    return this;
  }

  registerGateway(gateway, source) {
    gateway.register("pixelmug.list", async (ctx) => {
      gateway.touchSession(ctx);
      return { entityIds: this.forChat(ctx.chat, source).map((item) => item.entityId) };
    });
    gateway.register("pixelmug.set", async (ctx) => {
      await gateway.assertControlAllowed(ctx, "pixelmug.set", ctx.webAppData?.payload || {});
      const payload = ctx.webAppData?.payload || {};
      const entityId = String(payload.entityId || "");
      const entity = this.bridges[source]?.entities.get(entityId);
      if (!entity || !SUPPORTED_DOMAINS.has(entity.domain)) throw channelError(404, "Unknown PixelMug entity");
      await this.setSubscription(ctx, source, entity, Boolean(payload.enabled));
      return { entityIds: this.forChat(ctx.chat, source).map((item) => item.entityId) };
    });
  }

  async setSubscription(ctx, source, entity, enabled) {
    const chatId = String(ctx.chat?.id || "");
    if (!chatId) throw channelError(400, "Unable to identify the current chat");
    const matching = this.records.filter((item) => item.chatId === chatId && item.source === source && item.entityId === entity.entityId);

    if (!enabled) {
      this.records = this.records.filter((item) => !matching.includes(item));
      await this.persist();
      await Promise.allSettled(matching.map((item) => this.push(item, encode("REMOVE", source, entity.entityId))));
      return;
    }

    const devices = (await this.bot.getBoundDevices(ctx)).filter((item) => isPixelMug(item, this.device));
    const bound = devices[0];
    if (!bound) throw channelError(409, "Bind a PixelMugS1 to this chat first");
    const record = {
      chatId,
      chatType: String(ctx.chat?.type || "private"),
      deviceId: deviceKey(bound),
      slot: Number(bound.slot || 1),
      source,
      entityId: entity.entityId,
      objectId: entity.entityId.split(".").slice(1).join("."),
    };
    this.records = this.records.filter((item) => !(item.chatId === chatId && item.source === source && item.entityId === entity.entityId));
    this.records.push(record);
    await this.persist();
    await this.push(record, encode("SUB", source, entity.entityId));
    await this.pushState(record, entity.state);
  }

  async handleStateChanged(source, event) {
    const entityId = String(event?.entityId || event?.entity?.entityId || "");
    const oldState = pixelMugState(entityId, event?.oldState);
    const newState = pixelMugState(entityId, event?.newState ?? event?.entity?.state);
    if (!entityId || !oldState || !newState || oldState === newState) return;
    const records = this.records.filter((item) => item.source === source && item.entityId === entityId);
    await Promise.allSettled(records.map((item) => this.push(item, encode("EVENT", source, entityId, oldState, newState))));
  }

  async handleDeviceNotify(ctx) {
    const deviceId = String(ctx.from?.id || "");
    if (!deviceId) return;
    for (const event of this.device.parseNotify(ctx.tal?.notify || [])) {
      if (event.name !== "mpyVmEvent") continue;
      const request = parseRequest(event.params?.value);
      if (!request) continue;
      const records = this.records.filter((item) => item.deviceId === deviceId);
      if (request.type === "SYNC") {
        for (const record of records) {
          await this.push(record, encode("SUB", record.source, record.entityId));
          await this.pushCurrent(record);
        }
      } else if (request.type === "GET") {
        const record = records.find((item) => item.source === request.source && item.entityId === request.entityId);
        if (record) await this.pushCurrent(record);
      }
    }
  }

  forChat(chat, source) {
    const chatId = String(chat?.id || "");
    return this.records.filter((item) => item.chatId === chatId && item.source === source);
  }

  async pushCurrent(record) {
    const state = this.bridges[record.source]?.entities.get(record.entityId)?.state;
    await this.pushState(record, state);
  }

  async pushState(record, state) {
    const normalized = pixelMugState(record.entityId, state);
    if (normalized) await this.push(record, encode("STATE", record.source, record.entityId, normalized));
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

  persist() {
    const body = `${JSON.stringify({ version: 1, subscriptions: this.records }, null, 2)}\n`;
    this.writeChain = this.writeChain.then(async () => {
      await mkdir(dirname(this.storagePath), { recursive: true });
      const temporary = `${this.storagePath}.tmp`;
      await writeFile(temporary, body, "utf8");
      await rename(temporary, this.storagePath);
    });
    return this.writeChain;
  }
}

export function binaryState(value) {
  const state = String(value?.state ?? value ?? "").toLowerCase();
  return state === "on" ? "ON" : state === "off" ? "OFF" : "";
}

export function pixelMugState(entityId, value) {
  const domain = String(entityId || "").split(".", 1)[0];
  if (domain === "switch") return binaryState(value);
  if (domain === "lock") {
    const state = String(value?.state ?? value ?? "").toLowerCase();
    return LOCK_STATES.has(state) ? state.toUpperCase() : "";
  }
  return "";
}

export function parseRequest(value) {
  const parts = String(value || "").split("|");
  if (parts[0] !== PROTOCOL) return undefined;
  if (parts[1] === "SYNC" && parts.length === 2) return { type: "SYNC" };
  if (parts[1] === "GET" && parts.length === 4 && ["lan", "external"].includes(parts[2]) && parts[3]) {
    return { type: "GET", source: parts[2], entityId: parts[3] };
  }
  return undefined;
}

function encode(type, ...values) {
  return [PROTOCOL, type, ...values].join("|");
}

function validRecord(value) {
  return value && value.chatId && value.deviceId && value.entityId && ["lan", "external"].includes(value.source);
}

function deviceKey(device) {
  return String(device?.deviceId || device?.id || device?.sn || device?.slotId || "");
}

function isPixelMug(device, sdk) {
  return device?.talId === sdk.talId || device?.deviceTalId === sdk.talId || (device?.compatible || []).includes(sdk.talId);
}

function channelError(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}
