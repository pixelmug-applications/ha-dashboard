import { createHash } from "node:crypto";
import { normalizeDashboardSettings } from "../common/display-settings.js";
import { suggestBoardShortName } from "../common/board-entity.js";
import { boardIconSlot } from "./board-entities.js";

const CHUNK_BYTES = 144;
const MAX_CONFIG_BYTES = 65536;

function reminderScope(target) {
  return target ? createHash("sha256")
    .update(JSON.stringify([target.source, target.chatId, target.reminderEpoch ?? target.updatedAt]))
    .digest("hex").slice(0, 16) : "";
}

export class DeviceConfigSync {
  channels = new Set();
  applied = new Map();
  transfers = new Map();
  retiredTargets = new Map();
  sequence = 0;
  activation = 0;

  target(deviceId) {
    return [...this.channels].flatMap(channel => channel.configTargets)
      .filter(target => target.deviceId === deviceId).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  }

  nextActivation(deviceId) {
    this.activation = Math.max(Date.now(), this.activation + 1, (this.target(deviceId)?.updatedAt || 0) + 1);
    return this.activation;
  }

  isActive(deviceId, channel, record) {
    const target = this.target(deviceId);
    return Boolean(target && channel.configTargets.includes(target) && target.source === record.source && target.chatId === record.chatId);
  }

  reminderScope(deviceId, channel, route) {
    return this.isActive(deviceId, channel, route) ? reminderScope(this.target(deviceId)) : "";
  }

  snapshot(deviceId, override, target) {
    target ||= this.target(deviceId);
    const channel = override?.channel || [...this.channels].find(item => item.configTargets.includes(target));
    const records = override?.records || channel?.records || [];
    const items = records.filter(record => target && record.deviceId === deviceId && record.source === target.source && record.chatId === target.chatId).map(record => ({
      source: record.source, entityId: record.entityId, domain: record.domain,
      displayName: record.displayName, deviceClass: record.deviceClass || "",
      shortName: record.shortName || suggestBoardShortName(record.displayName, record.entityId),
      iconSlot: boardIconSlot(record.domain, record.deviceClass),
      ...(record.fieldPaths?.length ? { fieldPaths: record.fieldPaths } : {}),
    })).sort((a, b) => a.source.localeCompare(b.source) || a.entityId.localeCompare(b.entityId));
    const settings = normalizeDashboardSettings(target?.settings);
    const payload = Buffer.from(JSON.stringify({ source: target?.source || "", reminderScope: reminderScope(target), items, settings }), "utf8");
    if (payload.length > MAX_CONFIG_BYTES) throw Object.assign(new Error("PixelMug configuration is too large."), { code: 400 });
    const revision = createHash("sha256").update(payload).digest("hex").slice(0, 24);
    return { payload, revision, settings, items };
  }

  status(deviceId, channel, source, chatId) {
    const target = channel.configTargets.find(item => item.deviceId === deviceId && item.source === source && item.chatId === chatId);
    const settings = normalizeDashboardSettings(target?.settings);
    if (!target || !this.isActive(deviceId, channel, target)) return { settings, synced: false, pending: false };
    const { revision } = this.snapshot(deviceId);
    const synced = this.applied.get(deviceId) === revision;
    return { settings, synced, pending: !synced };
  }

  removeChannel(channel, targets) {
    this.channels.delete(channel);
    for (const target of targets) {
      this.retiredTargets.set(target.deviceId, { ...target, channel });
      this.queue(target.deviceId);
    }
  }

  queue(deviceId) {
    if (!deviceId || this.transfers.has(deviceId)) return;
    const target = this.target(deviceId);
    const retired = this.retiredTargets.get(deviceId);
    const channel = [...this.channels].find(item => item.configTargets.includes(target)) || retired?.channel;
    if (!channel || !(target || retired)) return;
    const { revision, payload } = this.snapshot(deviceId);
    if (this.applied.get(deviceId) === revision) return;
    this.applied.delete(deviceId);
    const transfer = this.send(channel, target || retired, revision, payload)
      .catch(error => channel.logger.warn("[ha-dashboard] PixelMug configuration is pending", error.message))
      .finally(() => {
        this.transfers.delete(deviceId);
        if (this.snapshot(deviceId).revision !== revision) this.queue(deviceId);
      });
    this.transfers.set(deviceId, transfer);
  }

  async send(channel, target, revision, payload) {
    const count = Math.ceil(payload.length / CHUNK_BYTES);
    this.sequence = Math.max(Date.now(), this.sequence + 1);
    const sequence = this.sequence;
    for (let index = 0; index < count; index++) {
      const chunk = payload.subarray(index * CHUNK_BYTES, (index + 1) * CHUNK_BYTES).toString("base64");
      await channel.push(target, `HAD1|CFG|${revision}|${sequence}|${index}|${count}|${chunk}`);
    }
  }

  report(deviceId, request) {
    if (!this.target(deviceId) && !this.retiredTargets.has(deviceId)) return;
    const current = this.snapshot(deviceId).revision;
    if (request.revision === current) {
      this.applied.set(deviceId, current);
      this.retiredTargets.delete(deviceId);
    } else if (request.type === "SYNC") {
      this.applied.delete(deviceId);
      this.queue(deviceId);
    }
  }
}
