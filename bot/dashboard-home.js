import { getConfig, getStates } from "home-assistant-js-websocket";
import { sensorDisplayPrecision } from "./board-entities.js";

const REGISTRIES = ["entity", "device", "label"];
const PIXELMUG_NOTIFY_EVENT = "pixelmug_notify";

export class DashboardHome {
  constructor({ transport, onStateChanged, onNotification, logger = console }) {
    this.transport = transport;
    this.onStateChanged = onStateChanged;
    this.onNotification = onNotification;
    this.logger = logger;
    this.states = new Map();
    this.entityRegistry = new Map();
    this.devices = new Map();
    this.labelRegistry = new Map();
  }

  get connected() { return Boolean(this.ready && this.connection?.connected); }
  get authorizationError() { return this.transport.authorizationError; }

  renew(transport) {
    this.stop();
    this.transport = transport;
  }

  async start() {
    if (this.connection) {
      if (this.connection.connected && !this.ready) await this.sync();
      return;
    }

    const attempt = this.startAttempt = {};
    const connection = await this.transport.connect();
    if (this.startAttempt !== attempt) {
      connection.close();
      return;
    }
    this.connection = connection;
    this.bufferedStates = new Map();
    connection.addEventListener("disconnected", () => {
      clearTimeout(this.registryTimer);
      this.ready = false;
      this.syncTask = undefined;
      this.bufferedStates = new Map();
    });
    connection.addEventListener("ready", () => {
      void this.sync().catch(error => this.logger.warn("[ha-dashboard] Unable to refresh home after reconnect", error));
    });

    try {
      await Promise.all([
        connection.subscribeEvents(({ data }) => this.updateState(data), "state_changed"),
        ...REGISTRIES.map(registry => connection.subscribeEvents(() => this.scheduleRegistryRefresh(), `${registry}_registry_updated`)),
      ]);
      await this.sync();
      // The official connection restores this subscription along with the others after reconnecting.
      void connection.subscribeEvents(({ data }) => {
        if (!this.connected) return;
        void this.onNotification(data).catch(error => this.logger.warn("[ha-dashboard] Unable to send automation notification", error));
      }, PIXELMUG_NOTIFY_EVENT).catch(error => {
        if (this.connection === connection) this.logger.warn("[ha-dashboard] Unable to subscribe to automation notifications", error);
      });
    } catch (error) {
      if (this.connection === connection) this.stop();
      throw error;
    }
  }

  stop() {
    const connection = this.connection;
    this.connection = undefined;
    this.startAttempt = undefined;
    this.ready = false;
    this.syncTask = undefined;
    clearTimeout(this.registryTimer);
    connection?.close();
  }

  getEntity(entityId) {
    const state = this.states.get(entityId);
    if (!state) return;
    const domain = entityId.split(".", 1)[0];
    if (domain === "update") return;
    const registry = this.entityRegistry.get(entityId);
    return {
      ...state, entityId, domain, registry,
      name: registry?.name || state.attributes?.friendly_name || entityId.split(".").slice(1).join(".").replaceAll("_", " "),
      device: this.devices.get(registry?.device_id),
    };
  }

  listEntities() {
    return [...this.states.keys()].map(entityId => this.getEntity(entityId)).filter(Boolean);
  }

  fireEvent(eventType, data) {
    if (!this.connected) throw new Error("The Home Assistant connection is offline.");
    return this.connection.sendMessagePromise({ type: "fire_event", event_type: eventType, event_data: data });
  }

  sync() {
    if (this.syncTask) return this.syncTask;
    const connection = this.connection;
    const buffered = this.bufferedStates;
    const previousRegistry = this.entityRegistry;
    this.syncTask = (async () => {
      const [states, config] = await Promise.all([getStates(connection), getConfig(connection), this.refreshRegistries(connection)]);
      if (this.connection !== connection || this.bufferedStates !== buffered || !connection.connected) return;
      const previous = this.states;
      this.states = new Map(states.map(state => [state.entity_id, state]));
      for (const [id, state] of buffered) this.setState(id, state);
      buffered.clear();
      this.config = config;
      this.ready = true;
      if (this.registriesDirty) this.scheduleRegistryRefresh();
      for (const id of new Set([...previous.keys(), ...this.states.keys()])) {
        this.publishState(id, previous.get(id), this.states.get(id), previousRegistry);
      }
    })().finally(() => {
      if (this.connection === connection && this.bufferedStates === buffered) this.syncTask = undefined;
    });
    return this.syncTask;
  }

  updateState({ entity_id: id, new_state: state } = {}) {
    if (!id) return;
    if (!this.ready) {
      this.bufferedStates.set(id, state);
      return;
    }
    const previous = this.states.get(id);
    this.setState(id, state);
    this.publishState(id, previous, state);
  }

  setState(id, state) {
    if (state) this.states.set(id, state);
    else this.states.delete(id);
  }

  publishState(entityId, oldState, newState, previousRegistry = this.entityRegistry) {
    void this.onStateChanged({
      entityId,
      oldState: oldState && { ...oldState, registry: previousRegistry.get(entityId) },
      newState: newState && { ...newState, registry: this.entityRegistry.get(entityId) },
    }).catch(error => {
      this.logger.warn("[ha-dashboard] Unable to send state change", error);
    });
  }

  async refreshRegistries(connection) {
    const buffered = this.bufferedStates;
    this.registriesDirty = false;
    const [entities, devices, labels] = await Promise.all(REGISTRIES.map(registry =>
      connection.sendMessagePromise({ type: `config/${registry}_registry/list` })));
    if (this.connection !== connection || this.bufferedStates !== buffered) return;
    const previousRegistry = this.entityRegistry;
    this.entityRegistry = new Map(entities.map(entry => [entry.entity_id, entry]));
    this.devices = new Map(devices.map(entry => [entry.id, entry]));
    this.labelRegistry = new Map(labels.map(entry => [entry.label_id, entry]));
    if (this.connected) {
      for (const [id, state] of this.states) {
        if (id.startsWith("sensor.") && sensorDisplayPrecision(previousRegistry.get(id)) !== sensorDisplayPrecision(this.entityRegistry.get(id))) {
          this.publishState(id, state, state, previousRegistry);
        }
      }
    }
  }

  scheduleRegistryRefresh() {
    this.registriesDirty = true;
    if (!this.connected) return;
    clearTimeout(this.registryTimer);
    const connection = this.connection;
    this.registryTimer = setTimeout(() => {
      if (this.connected && this.connection === connection) {
        void this.refreshRegistries(connection).catch(error => this.logger.warn("[ha-dashboard] Unable to refresh registries", error));
      }
    }, 250);
  }
}
