import { randomUUID } from "node:crypto";
import { createConnection, ERR_INVALID_AUTH } from "home-assistant-js-websocket";

const TIMEOUT_MS = 15_000;
const MAX_CHUNKS = 1024;
const MAX_CHUNK_CHARS = 64 * 1024;
const MAX_TRANSFERS = 8;
const SESSION_ERRORS = new Set(["session_not_found", "connector_offline", "ha_ws_not_ready"]);

export class HassExternalClient {
  constructor({ baseUrl, token }) {
    this.url = new URL("/user/connect", baseUrl).href;
    this.token = token;
  }

  connect() {
    return createConnection({ createSocket: () => new RelaySocket(this.url).open(this.token) });
  }
}

// Expose the Connector's already authenticated HA session to the official HA client.
class RelaySocket extends EventTarget {
  OPEN = 1;
  readyState = 0;
  // The current Connector consumes HA's auth_ok and does not forward the version.
  haVersion = "0.0.0";
  sessionId = randomUUID();
  commands = new Map();
  chunks = new Map();

  constructor(url) {
    super();
    this.socket = new WebSocket(url);
  }

  open(token) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.close(new Error("Timed out opening the Home Assistant Relay session")), TIMEOUT_MS);
      this.handshake = {
        resolve: () => { clearTimeout(timer); resolve(this); },
        reject: error => { clearTimeout(timer); reject(error); },
        authenticated: false,
      };
      this.socket.addEventListener("open", () => {
        try {
          this.socket.send(JSON.stringify({ type: "auth", token }));
        } catch {
          this.close(new Error("Unable to authenticate to Home Assistant Relay"));
        }
      }, { once: true });
      this.socket.addEventListener("message", ({ data }) => {
        try {
          this.receive(JSON.parse(data));
        } catch {
          this.close(new Error("Invalid message from Home Assistant Relay"));
        }
      });
      this.socket.addEventListener("error", () => this.close(new Error("Home Assistant Relay WebSocket failed")), { once: true });
      this.socket.addEventListener("close", () => this.close(), { once: true });
    });
  }

  send(text) {
    if (this.readyState !== this.OPEN) throw new Error("Home Assistant Relay session is offline");
    const message = JSON.parse(text);
    this.sendEnvelope("ha_ws_send", String(message.id), { message });
    this.commands.set(message.id, setTimeout(() => this.rejectCommand(message.id, {
      code: "relay_timeout", message: "Timed out waiting for Home Assistant",
    }), TIMEOUT_MS));
  }

  sendEnvelope(event, eventId, data = {}) {
    this.socket.send(JSON.stringify({ type: "event", eventId, event, data: { sessionId: this.sessionId, ...data } }));
  }

  receive(frame) {
    if (this.readyState === 3) return;
    if (this.handshake && !this.handshake.authenticated) {
      if (frame.type === "auth_invalid" || frame.type === "auth_failed") return this.close(ERR_INVALID_AUTH);
      if (frame.type !== "auth_ok") return this.close(new Error("Unexpected Home Assistant Relay authentication response"));
      this.handshake.authenticated = true;
      this.sendEnvelope("ha_ws_open", "open");
      return;
    }

    if (frame.type === "response") {
      if (this.handshake && frame.eventId === "open") {
        if (!frame.success) return this.close(new Error(frame.error?.message || "Unable to open the Home Assistant Relay session"));
        const { resolve } = this.handshake;
        this.handshake = undefined;
        this.readyState = this.OPEN;
        resolve();
      } else if (!frame.success) {
        const id = Number(frame.eventId);
        if (SESSION_ERRORS.has(frame.error?.code)) this.close();
        else this.rejectCommand(id, frame.error || { code: "relay_error", message: "Home Assistant Relay request failed" });
      }
      return;
    }

    if (frame.type !== "event" || frame.data?.sessionId !== this.sessionId) return;
    if (frame.event === "ha_ws_closed") this.close();
    else if (frame.event === "ha_ws_message") this.receiveHaMessage(frame.data.message);
    else if (frame.event === "ha_ws_message_chunk") this.receiveChunk(frame.data);
  }

  receiveHaMessage(message) {
    if (Array.isArray(message)) {
      for (const entry of message) this.receiveHaMessage(entry);
      return;
    }
    if (!message || typeof message !== "object") return;
    if (message.type === "result" || message.type === "pong") {
      if (!this.commands.has(message.id)) return;
      clearTimeout(this.commands.get(message.id));
      this.commands.delete(message.id);
    }
    this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) }));
  }

  rejectCommand(id, error) {
    if (!this.commands.has(id)) return;
    this.receiveHaMessage({ id, type: "result", success: false, error });
  }

  receiveChunk({ transferId, index, total, encoding, chunk }) {
    if (typeof transferId !== "string" || encoding !== "base64json" ||
        !Number.isInteger(total) || total < 1 || total > MAX_CHUNKS ||
        !Number.isInteger(index) || index < 0 || index >= total ||
        typeof chunk !== "string" || chunk.length > MAX_CHUNK_CHARS) return;
    let transfer = this.chunks.get(transferId);
    if (!transfer) {
      if (this.chunks.size >= MAX_TRANSFERS) return;
      transfer = { total, parts: new Map(), timer: setTimeout(() => this.chunks.delete(transferId), TIMEOUT_MS) };
      this.chunks.set(transferId, transfer);
    }
    if (transfer.total !== total || transfer.parts.has(index)) return;
    transfer.parts.set(index, chunk);
    if (transfer.parts.size !== total) return;
    clearTimeout(transfer.timer);
    this.chunks.delete(transferId);
    const encoded = Array.from({ length: total }, (_, i) => transfer.parts.get(i)).join("");
    this.receiveHaMessage(JSON.parse(Buffer.from(encoded, "base64").toString("utf8")));
  }

  close(error = new Error("Home Assistant Relay session closed")) {
    if (this.readyState === 3) return;
    const wasOpen = this.readyState === this.OPEN;
    this.readyState = 3;
    this.handshake?.reject(error);
    this.handshake = undefined;
    for (const timer of this.commands.values()) clearTimeout(timer);
    for (const transfer of this.chunks.values()) clearTimeout(transfer.timer);
    this.commands.clear();
    this.chunks.clear();
    if (this.socket.readyState < 2) {
      try {
        if (wasOpen && this.socket.readyState === 1) this.sendEnvelope("ha_ws_close", "close");
      } finally {
        this.socket.close();
        this.dispatchEvent(new Event("close"));
      }
      return;
    }
    this.dispatchEvent(new Event("close"));
  }
}
