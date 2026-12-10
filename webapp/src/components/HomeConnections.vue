<script setup>
import { localizeError } from "../errorText.js";
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  mdiArrowLeft, mdiChevronRight, mdiCloudOutline, mdiDeleteOutline, mdiFileCodeOutline, mdiHomeOutline, mdiInformationOutline,
  mdiContentSaveOutline, mdiLayersTripleOutline, mdiLinkVariant, mdiMagnify, mdiPencilOutline, mdiPlus, mdiRefresh, mdiServerOutline,
  mdiShareVariantOutline, mdiSwapHorizontal, mdiTicketConfirmationOutline, mdiWifi,
} from "@mdi/js";
import DashboardBrand from "./DashboardBrand.vue";
import DashboardButtonMark from "./DashboardButtonMark.vue";
import HomeConnectionCard from "./HomeConnectionCard.vue";
import pixelHome from "../../assets/pixel-home.svg";
import pixelRelay from "../../assets/pixel-replay.svg";
import localNetworkIcon from "../../assets/local-network.svg";
import relayConnectionIcon from "../../assets/relay-connection.svg";

const props = defineProps({ request: { type: Function, required: true }, chinese: Boolean, launch: { type: Object, required: true } });
const emit = defineEmits(["connected"]);
const page = ref("entry");
const model = ref();
const selected = ref();
const busy = ref(false);
const error = ref("");
const servers = ref();
const discovering = ref(false);
const chosenHomeId = ref("");
const chosenServerUrl = ref("");
const authorization = ref();
const name = ref("");
const address = ref("");
const inviteCode = ref("");
const relayStatus = ref();
const copied = ref(false);
const checkedAddress = ref("");
const addFrom = ref("entry");
const manualFrom = ref("search");
const returnToDetails = ref(false);
const waitingForLocal = ref(false);
const connectingFrom = ref("entry");
const connectorStep = ref(2);
let poll;
let activeOperation;

const text = (zh, en) => props.chinese ? zh : en;
const homeHeadings = {
  add: ["添加家庭", "Add home", "选择连接 Home Assistant 的方式。", "Choose how to connect a Home Assistant home."],
  search: ["发现家庭", "Discover homes", "在局域网内查找 Home Assistant 实例。", "Search your local network for Home Assistant instances."],
  choose: ["切换家庭", "Switch home", "选择要打开的已保存家庭。", "Choose which saved home to open."],
  manage: ["管理家庭", "Manage homes", "查看并管理已保存的家庭连接。", "View and manage your saved Home Assistant connections."],
  detail: ["连接详情", "Connection details", "查看和管理这个家庭的连接。", "View and manage this Home Assistant connection."],
  manual: ["手动输入地址", "Enter address manually", "自动发现找不到家庭时，可手动连接。", "Use this when discovery doesn’t find your Home Assistant home."],
  edit: ["编辑连接", "Edit connection", "更新 PixelMug 中保存的连接信息。", "Update the connection details saved in PixelMug."],
  remove: ["移除连接记录", "Remove connection record"],
  authorize: ["连接 Home Assistant", "Connect to Home Assistant", "在 Home Assistant 登录授权后，会自动回到 PixelMug。", "After you sign in and authorize in Home Assistant, you will return to PixelMug automatically."],
  redeem: ["通过 Relay 连接", "Connect with Relay"],
  connector: ["设置 Connector", "Set up Connector"],
};
const homeHeading = computed(() => {
  if (page.value !== "connecting" || !selected.value) return homeHeadings[page.value];
  const { name, baseUrl } = selected.value;
  return baseUrl ? [name, name, baseUrl, baseUrl] : [name, name];
});
const usesHomeHeading = computed(() => page.value === "entry" || Boolean(homeHeading.value));
const relayStep = computed(() => page.value === "redeem" ? 1 : connectorStep.value);
const relayConnected = computed(() => page.value === "connector" && relayStatus.value?.connected && !relayStatus.value?.revoked);
const homes = computed(() => [...model.value?.homes || []].sort((a, b) => (b.lastUsedAt || 0) - (a.lastUsedAt || 0)));
const recent = computed(() => homes.value[0]);
const lastOpenedId = computed(() => recent.value?.lastUsedAt ? recent.value.id : undefined);
const localHomeCount = computed(() => homes.value.filter(home => home.kind === "lan").length);
const relayHomeCount = computed(() => homes.value.filter(home => home.kind === "relay").length);
const chosenHome = computed(() => homes.value.find(home => home.id === chosenHomeId.value) || recent.value);
const chosenServer = computed(() => servers.value?.find(server => server.url === chosenServerUrl.value) || servers.value?.[0]);
const config = computed(() => {
  const { serverUrl, connectorToken } = relayStatus.value || {};
  return connectorToken ? `server_url: ${JSON.stringify(serverUrl)}\ntoken: ${JSON.stringify(connectorToken)}\nallow_insecure_ws: false` : "";
});

function connectionType(home) {
  return home.kind === "relay" ? text("远程连接 · Relay", "Remote · Relay") : text("局域网直连", "Local network");
}

function actionLabel(home) {
  if (home.authRequired && home.kind === "lan") return text("重新授权", "Authorize again");
  if (home.kind === "relay" && !home.connected && !home.lastUsedAt) return text("继续设置", "Continue setup");
  return text("进入面板", "Open dashboard");
}

function go(next) {
  page.value = next;
  waitingForLocal.value = false;
  copied.value = false;
  error.value = "";
  if (next === "choose") chosenHomeId.value = "";
  if (next === "search") chosenServerUrl.value = "";
}

function back() {
  switch (page.value) {
    case "add": return go(addFrom.value);
    case "detail": return go("manage");
    case "remove": return go("detail");
    case "edit": return go("detail");
    case "search": return go(model.value?.homes.length ? "add" : "entry");
    case "manual": return go(manualFrom.value);
    case "connecting":
      activeOperation = undefined;
      busy.value = false;
      return go(connectingFrom.value);
    case "authorize": return run(async () => {
      const { homeId, previousPage } = authorization.value;
      if (authorization.value.attemptId) await props.request("ha.local.cancel");
      if (previousPage === "detail") details(homes.value.find(home => home.id === homeId));
      else go(previousPage);
    });
    case "redeem": return go(model.value?.homes.length ? "add" : "entry");
    case "connector": return go(returnToDetails.value ? "detail" : "entry");
    default: return go("entry");
  }
}

async function run(operation, { quiet = false } = {}) {
  if (busy.value) return;
  const id = Symbol();
  activeOperation = id;
  busy.value = true;
  if (!quiet) error.value = "";
  try { await operation(); }
  catch (cause) { if (activeOperation === id) error.value = cause.message; }
  finally {
    if (activeOperation === id) {
      activeOperation = undefined;
      busy.value = false;
    }
  }
}

async function reload() {
  model.value = await props.request("ha.homes.list");
}

function beginSearch() {
  servers.value = undefined;
  name.value = "";
  address.value = "";
  go("search");
  void discover();
}

function discover() {
  return run(async () => {
    discovering.value = true;
    try { servers.value = (await props.request("ha.local.discover")).servers; }
    finally { discovering.value = false; }
  });
}

function showManual(from) {
  manualFrom.value = from;
  go("manual");
}

function showAdd(from) {
  addFrom.value = from;
  go("add");
}

async function authorize(baseUrl, homeId, label, manage = false) {
  const previousPage = page.value === "authorize" ? authorization.value.previousPage : page.value;
  authorization.value = { baseUrl, homeId, label, manage, previousPage };
  go("authorize");
  const response = await props.request("ha.local.begin", { baseUrl, id: homeId, name: label, manage });
  if (!response?.authorizeUrl) {
    throw new Error(text("未收到 Home Assistant 登录地址，请重试。", "Home Assistant did not return a sign-in URL. Please try again."));
  }
  authorization.value.href = response.authorizeUrl;
  authorization.value.attemptId = response.attemptId;
  if (response.home) {
    selected.value = response.home;
    model.value = { ...model.value, homes: model.value.homes.map(home => home.id === response.home.id ? response.home : home) };
    authorization.value.previousPage = "detail";
  }
}

function retryAuthorization() {
  const { baseUrl, homeId, label, manage } = authorization.value;
  return run(() => authorize(baseUrl, homeId, label, manage));
}

async function selectServer(server) {
  await run(async () => {
    const saved = homes.value.find(home => home.baseUrl === server.url);
    if (saved && !saved.authRequired) details(saved);
    else if (saved) await authorize(saved.baseUrl, saved.id, saved.name);
    else await authorize(server.url, undefined, server.name);
  });
}

function openManual() {
  return run(async () => {
    const url = new URL(address.value).href.replace(/\/$/, "");
    const saved = homes.value.find(home => home.kind === "lan" && home.baseUrl === url);
    if (saved && !saved.authRequired) details(saved);
    else if (saved) await authorize(saved.baseUrl, saved.id, saved.name);
    else await authorize(address.value, undefined, name.value);
  });
}

function enter(home) {
  go("entry");
  emit("connected", home);
}

function applyLocal(status) {
  if (!status || status.id !== selected.value?.id) {
    waitingForLocal.value = false;
    throw new Error(text("未收到该家庭的连接状态，请重试。", "No connection status was returned for this home. Please try again."));
  }
  selected.value = status;
  if (status.connected) return enter(status);
  waitingForLocal.value = status.connecting;
  if (!status.connecting) error.value = status.error || text("无法连接到这个家庭。", "Could not reach this home.");
}

async function requestLocalConnection(type, id) {
  const operation = activeOperation;
  const status = await props.request(type, { id });
  if (activeOperation === operation && page.value === "connecting") applyLocal(status);
}

async function open(home) {
  selected.value = home;
  if (home.kind === "lan") {
    if (home.authRequired) return authorize(home.baseUrl, home.id, home.name);
    if (page.value !== "connecting") connectingFrom.value = page.value;
    go("connecting");
    await requestLocalConnection("ha.local.open", home.id);
  } else {
    const status = await props.request("ha.hosted.open", { id: home.id });
    if (status.connected) return enter(home);
    if (page.value === "connector") {
      relayStatus.value = { ...relayStatus.value, connected: false, online: status.online, revoked: status.revoked };
      return;
    }
    await connector(false);
  }
}

function relayChoice() {
  const home = homes.value.find(item => item.kind === "relay");
  if (home) {
    selected.value = home;
    return run(() => connector(false));
  }
  inviteCode.value = "";
  go("redeem");
}

async function redeem() {
  await run(async () => {
    await props.request("ha.hosted.redeem", { inviteCode: inviteCode.value });
    inviteCode.value = "";
    await reload();
    selected.value = homes.value.find(item => item.kind === "relay");
    await connector(false);
  });
}

async function connector(fromDetails) {
  go("connector");
  returnToDetails.value = fromDetails;
  connectorStep.value = 2;
  relayStatus.value = undefined;
  await checkRelay();
}

async function checkRelay() {
  relayStatus.value = await props.request("ha.hosted.status");
  if (relayStatus.value.online || relayStatus.value.connected) connectorStep.value = 3;
}

function refreshRelay() {
  return run(async () => {
    connectorStep.value = 3;
    await checkRelay();
  });
}

async function copyConfig() {
  try { await navigator.clipboard.writeText(config.value); copied.value = true; }
  catch { error.value = text("请长按配置内容手动复制。", "Press and hold the configuration to copy it."); }
}

function details(home) {
  if (!home) {
    go("manage");
    error.value = text("这条连接记录已不存在。", "This connection record no longer exists.");
    return;
  }
  selected.value = home;
  go("detail");
}

function edit() {
  name.value = selected.value.name;
  address.value = selected.value.baseUrl || "";
  checkedAddress.value = "";
  go("edit");
}

function checkAddress() {
  return run(async () => {
    checkedAddress.value = "";
    const { baseUrl } = await props.request("ha.local.checkAddress", { baseUrl: address.value });
    checkedAddress.value = baseUrl;
  });
}

function saveEdit() {
  return run(async () => {
    const home = selected.value;
    if (home.kind === "lan" && address.value.replace(/\/$/, "") !== home.baseUrl) {
      await authorize(address.value, home.id, name.value, true);
      return;
    }
    const prefix = home.kind === "lan" ? "ha.local" : "ha.hosted";
    await props.request(`${prefix}.rename`, { id: home.id, name: name.value });
    await reload();
    details(homes.value.find(item => item.id === home.id));
  });
}

function remove() {
  return run(async () => {
    const home = selected.value;
    const prefix = home.kind === "lan" ? "ha.local" : "ha.hosted";
    await props.request(`${prefix}.remove`, { id: home.id });
    // Leave the confirmation screen before clearing the record it renders.
    go("manage");
    selected.value = undefined;
    model.value = { ...model.value, homes: homes.value.filter(item => item.id !== home.id) };
    await reload();
  });
}

onMounted(() => {
  void run(async () => {
    await reload();
    const manage = homes.value.find(home => home.id === props.launch.manage);
    const resume = homes.value.find(home => home.id === props.launch.resume);
    if (manage) details(manage);
    else if (resume) details(resume);
    else if (props.launch.error) error.value = model.value.error || text("HASS 授权未完成。", "Home Assistant authorization did not complete.");
  });
  poll = setInterval(() => {
    if (page.value === "connecting" && waitingForLocal.value) {
      void run(() => requestLocalConnection("ha.local.status", selected.value.id), { quiet: true });
    }
    if (page.value === "connector" && !relayConnected.value && !relayStatus.value?.revoked) void run(checkRelay, { quiet: true });
  }, 3000);
});
onUnmounted(() => clearInterval(poll));
</script>

<template>
  <main class="install-landing household-landing">
    <section class="install-card household-card" :class="{ 'household-home-card': usesHomeHeading }" :data-page="page" :aria-busy="busy">
      <DashboardBrand />
      <img v-if="!usesHomeHeading" class="household-illustration" :src="pixelHome" width="225" height="146" alt="" />
      <button v-if="!usesHomeHeading" class="household-back" type="button" :disabled="busy" @click="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowLeft" /></svg>{{ text('返回', 'Back') }}</button>
      <template v-if="page === 'entry'">
        <div class="household-home-heading">
          <h1><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiHomeOutline" /></svg>{{ text('你的家庭', 'Your homes') }}</h1>
          <p class="household-intro">{{ text('连接和管理 PixelMug 中的 Home Assistant 家庭。', 'Connect and manage your Home Assistant homes in PixelMug.') }}</p>
          <img class="home-heading-illustration" :src="pixelHome" width="225" height="146" alt="" />
        </div>
        <template v-if="recent">
          <HomeConnectionCard :home="recent" :connection-label="connectionType(recent)" :last-opened="recent.id === lastOpenedId" :last-opened-label="text('上次打开的家庭', 'Last opened')"
            :action-label="actionLabel(recent)" :busy="busy" @open="run(() => open(recent))" />
          <div class="household-list household-menu">
            <button v-if="homes.length > 1" class="household-row" type="button" :disabled="busy" @click="go('choose')"><span class="row-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiSwapHorizontal" /></svg></span><span><strong>{{ text('切换家庭', 'Switch home') }}</strong><small>{{ text('打开另一个已保存的家庭', 'Open a different saved home') }}</small></span></button>
            <button class="household-row" type="button" :disabled="busy" @click="showAdd('entry')"><span class="row-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPlus" /></svg></span><span><strong>{{ text('添加家庭', 'Add home') }}</strong><small>{{ text('连接新的 Home Assistant 实例', 'Connect a new Home Assistant instance') }}</small></span></button>
            <button class="household-row" type="button" :disabled="busy" @click="go('manage')"><span class="row-icon relay"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLayersTripleOutline" /></svg></span><span><strong>{{ text('管理家庭', 'Manage homes') }}</strong><small>{{ text('查看、编辑或移除已保存的连接', 'View, edit or remove saved connections') }}</small></span></button>
          </div>
        </template>
        <p v-else-if="!model && !error" role="status">{{ text('正在读取已保存的连接…', 'Loading saved connections…') }}</p>
        <button v-else-if="!model" type="button" :disabled="busy" @click="run(reload)">{{ text('重试', 'Retry') }}</button>
      </template>
      <div v-if="homeHeading" class="household-home-heading">
        <h1>
          <button class="heading-back" type="button" :aria-label="text('返回', 'Back')" :disabled="busy && page !== 'connecting'" @click="back"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiArrowLeft" /></svg></button>
          {{ text(homeHeading[0], homeHeading[1]) }}
        </h1>
        <p v-if="homeHeading.length > 2" class="household-intro">{{ text(homeHeading[2], homeHeading[3]) }}</p>
        <img v-if="page === 'redeem' || page === 'connector'" class="home-heading-illustration" :src="pixelRelay" width="128" height="100" alt="" />
        <img v-else class="home-heading-illustration" :src="pixelHome" width="225" height="146" alt="" />
      </div>
      <div v-if="model && (page === 'add' || (page === 'entry' && !recent))" class="household-list">
        <button class="household-row" type="button" :disabled="busy || !model.lan" @click="beginSearch()">
          <span class="row-icon connection-art"><img :src="localNetworkIcon" width="64" height="64" alt="" /></span>
          <span><strong>{{ text('搜索局域网', 'Discover on local network') }}</strong>
          <small>{{ model.lan ? text('查找与 Ha-dashboard Bot 同一网络的 Home Assistant', 'Find Home Assistant on the same network as the Ha-dashboard Bot') : text('请通过家里的 Studio Bot 连接', 'Open your local Studio Bot for LAN setup') }}</small></span>
          <svg class="row-arrow" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronRight" /></svg>
        </button>
        <button class="household-row" type="button" :disabled="busy || !model.relay" @click="relayChoice">
          <span class="row-icon connection-art relay"><img :src="relayConnectionIcon" width="64" height="76" alt="" /></span>
          <span><strong>{{ text('通过 Relay 连接', 'Connect with Relay') }}</strong>
          <small>{{ model.relay ? text('通过 Relay 远程连接家庭', 'Connect remotely through Relay') : text('请通过支持 Relay 的 Bot 连接', 'Open a Relay-enabled Bot for remote setup') }}</small></span>
          <svg class="row-arrow" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiChevronRight" /></svg>
        </button>
        <p v-if="model.lan" class="household-info manual-link">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiInformationOutline" /></svg>
          <span>{{ text('找不到家庭？', 'Can’t find your home?') }}
            <a href="#manual-address" :aria-disabled="busy || undefined" @click.prevent="!busy && showManual(page)">{{ text('手动输入地址', 'Enter address manually') }}</a>
          </span>
        </p>
      </div>
      <template v-if="page === 'choose' || page === 'manage'">
        <div v-if="homes.length" class="household-list">
          <button v-for="home in homes" :key="home.id" class="household-row" type="button" :disabled="busy"
            :aria-pressed="page === 'choose' ? chosenHome?.id === home.id : undefined"
            @click="page === 'manage' ? details(home) : chosenHomeId = home.id">
            <span class="row-icon" :class="home.kind"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="home.kind === 'relay' ? mdiCloudOutline : mdiHomeOutline" /></svg></span>
            <span><strong>{{ home.name }}</strong><small>{{ connectionType(home) }}<template v-if="home.baseUrl"> · {{ home.baseUrl }}</template></small></span>
            <span v-if="page === 'choose'" class="selection-dot" aria-hidden="true"></span>
          </button>
        </div>
        <p v-else>{{ text('暂无保存的连接。', 'No saved connections yet.') }}</p>
        <button v-if="page === 'choose' && chosenHome" class="install-primary" type="button" :disabled="busy" @click="run(() => open(chosenHome))"><DashboardButtonMark />{{ text('打开所选家庭', 'Open selected home') }}</button>
        <button v-if="page === 'manage'" class="install-primary" type="button" :disabled="busy" @click="showAdd('manage')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPlus" /></svg>{{ text('添加其他家庭', 'Add another home') }}</button>
      </template>
      <template v-if="page === 'search'">
        <p v-if="discovering" class="household-info discovery-status" role="status">
          <span class="discovery-signal" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="mdiWifi" /></svg></span>
          <span>{{ text('正在搜索局域网', 'Searching your local network') }}<span class="discovery-ellipsis" aria-hidden="true">...</span></span>
        </p>
        <p v-else-if="servers?.length === 0">{{ text('没有搜到家庭，可以手动输入地址。', 'No homes found. You can enter an address manually.') }}</p>
        <template v-if="servers?.length">
          <h2 class="household-list-title">{{ text('发现的家庭', 'Found homes') }}<small>{{ servers.length }}</small></h2>
          <div class="household-list">
            <button v-for="server in servers" :key="server.url" class="household-row" type="button" :disabled="busy" :aria-pressed="chosenServer?.url === server.url" @click="chosenServerUrl = server.url">
              <span class="row-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiHomeOutline" /></svg></span>
              <span><strong>{{ server.name }}</strong><small>{{ server.url }}</small></span><span class="selection-dot" aria-hidden="true"></span>
            </button>
          </div>
          <button class="install-primary" type="button" :disabled="busy" @click="selectServer(chosenServer)"><DashboardButtonMark />{{ text('连接所选家庭', 'Connect selected home') }}</button>
        </template>
        <div class="household-actions">
          <button type="button" :disabled="busy" @click="discover"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiRefresh" /></svg>{{ text('重新搜索', 'Search again') }}</button>
          <button type="button" :disabled="busy" @click="showManual('search')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPencilOutline" /></svg>{{ text('手动输入地址', 'Enter address manually') }}</button>
        </div>
      </template>
      <template v-if="page === 'manual' || (page === 'edit' && selected)">
        <form @submit.prevent="page === 'manual' ? openManual() : saveEdit()">
          <label><span class="connection-field-label"><svg v-if="page === 'edit'" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiHomeOutline" /></svg>{{ text('家庭名称', 'Home name') }}</span><input v-model.trim="name" maxlength="60" :required="page === 'edit'" :placeholder="text('例如：我家', 'e.g. My home')" /></label>
          <label v-if="page === 'manual' || selected.kind === 'lan'"><span class="connection-field-label"><svg v-if="page === 'edit'" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLinkVariant" /></svg>{{ text('Home Assistant 地址', 'Home Assistant address') }}</span><input v-model.trim="address" type="url" placeholder="http://192.168.0.104:8123" :disabled="busy" required @input="checkedAddress = ''; error = ''" /></label>
          <p v-if="page === 'edit' && selected.kind === 'lan' && address.replace(/\/$/, '') !== selected.baseUrl">{{ text('新地址会先保存。连接前需重新授权，并重新选择该连接的看板实体和提醒。', 'The new address is saved first. Authorize it before connecting, then select your board entities and reminders again.') }}</p>
          <p v-if="page === 'manual'" class="household-info"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiInformationOutline" /></svg>{{ text('直连时请使用 Home Assistant 的局域网地址。', 'Use your local Home Assistant URL for a LAN connection.') }}</p>
          <div class="household-actions">
            <button class="install-primary" :disabled="busy"><DashboardButtonMark v-if="page === 'manual'" /><svg v-else viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiContentSaveOutline" /></svg>{{ page === 'manual' ? text('连接', 'Connect') : text('保存更改', 'Save changes') }}</button>
            <button v-if="page === 'edit' && selected.kind === 'lan'" type="button" :disabled="busy || !address" @click="checkAddress"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiMagnify" /></svg>{{ text('检查地址', 'Check address') }}</button>
            <button v-if="page === 'manual'" type="button" :disabled="busy" @click="beginSearch()"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiWifi" /></svg>{{ text('改为搜索局域网', 'Search local network instead') }}</button>
          </div>
          <p v-if="page === 'edit' && checkedAddress" class="household-info" role="status">{{ text(`已在 ${checkedAddress} 找到 Home Assistant。`, `Home Assistant found at ${checkedAddress}.`) }}</p>
        </form>
      </template>
      <template v-if="page === 'connecting' && selected">
        <p v-if="waitingForLocal || busy" class="household-info discovery-status" role="status">
          <span class="discovery-signal" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="mdiWifi" /></svg></span>
          {{ text('正在连接 Home Assistant…', 'Connecting to Home Assistant…') }}
        </p>
        <div v-else class="household-actions">
          <button v-if="selected.authRequired" class="install-primary" type="button" @click="run(() => open(selected))">{{ text('重新授权', 'Authorize again') }}</button>
          <button v-else class="install-primary" type="button" @click="run(() => open(selected))">{{ text('重试连接', 'Retry connection') }}</button>
          <button type="button" @click="edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPencilOutline" /></svg>{{ text('编辑连接', 'Edit connection') }}</button>
        </div>
      </template>
      <template v-if="page === 'authorize' && authorization">
        <div class="household-featured">
          <h2 v-if="authorization.label">{{ authorization.label }}</h2>
          <div class="household-meta"><span class="connection-address"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLinkVariant" /></svg>{{ authorization.baseUrl }}</span></div>
        </div>
        <p v-if="busy && !authorization.href" role="status">{{ text('正在准备登录…', 'Preparing sign-in…') }}</p>
        <a v-else-if="authorization.href" class="install-primary household-sign-in" :href="authorization.href" target="_self" referrerpolicy="no-referrer"><DashboardButtonMark />{{ text('打开 Home Assistant 登录页', 'Open Home Assistant sign-in') }}</a>
        <button v-else class="install-primary" type="button" @click="retryAuthorization">{{ text('重试', 'Retry') }}</button>
      </template>
      <template v-if="page === 'redeem' || page === 'connector'">
        <ol class="connection-steps">
          <li v-for="(step, index) in [text('兑换邀请码', 'Redeem code'), text('设置 Connector', 'Set up Connector'), text('检查连接', 'Check connection')]" :key="step"
            :class="{ 'step-complete': index + 1 < relayStep || relayConnected }" :aria-current="index + 1 === relayStep ? 'step' : undefined"><span>{{ index + 1 }}</span>{{ step }}</li>
        </ol>
      </template>
      <template v-if="page === 'redeem'">
        <form @submit.prevent="redeem">
          <label>{{ text('六位字母邀请码', 'Six-letter invitation code') }}
            <span class="invitation-code">
              <input v-model.trim="inviteCode" maxlength="6" pattern="[A-Za-z]{6}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="relay-invitation-notice" required />
            </span>
          </label>
          <p id="relay-invitation-notice" class="relay-invitation-notice">{{ text('Relay 服务由 PixelMug 官方提供，供使用官方部署的 Ha-dashboard 应用的用户在家庭局域网外使用。请联系 PixelMug 官方社区获取邀请码。', 'PixelMug provides Relay for users of the officially hosted Ha-dashboard app to connect from outside their home network. Contact the official PixelMug community to request an invitation code.') }}</p>
          <button class="install-primary" :disabled="busy"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiTicketConfirmationOutline" /></svg>{{ text('兑换', 'Redeem') }}</button>
        </form>
      </template>
      <template v-if="page === 'connector'">
        <p v-if="relayStatus?.revoked" role="alert">{{ text('Relay 授权已失效。请移除这条记录，再用新的邀请码重新连接。', 'Relay authorization was revoked. Remove this record and reconnect using a new invitation.') }}</p>
        <template v-else>
          <p class="household-info" :class="{ 'connector-success': relayConnected }" role="status">
            <svg v-if="relayConnected" viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiCheckCircle" /></svg>
            {{ relayConnected ? text('Home Assistant 已连接', 'Home Assistant connected') : relayStatus?.online ? text('Connector 已上线，正在连接 Home Assistant…', 'Connector online. Connecting to Home Assistant…') : text('等待 Connector 上线', 'Waiting for Connector') }}
          </p>
          <label v-if="config" class="connector-config">{{ relayConnected ? text('Connector 配置（YAML）', 'Connector configuration (YAML)') : text('把配置粘贴到 HASS 的 PixelMug HA Connector 插件，然后启动插件。', 'Paste the configuration into the PixelMug HA Connector add-on and start it.') }}<textarea :value="config" rows="4" readonly @focus="$event.target.select()" /></label>
        </template>
        <div class="household-actions">
          <button v-if="relayConnected && selected" type="button" class="install-primary" :disabled="busy" @click="run(() => open(selected))"><DashboardButtonMark />{{ text('进入面板', 'Open dashboard') }}</button>
          <button v-if="config" type="button" :class="{ 'install-primary': !relayConnected }" @click="copyConfig">{{ copied ? text('已复制', 'Copied') : text('复制配置', 'Copy configuration') }}</button>
          <button v-if="!relayStatus?.revoked" type="button" :disabled="busy" @click="refreshRelay">{{ text('检查连接', 'Check connection') }}</button>
          <button type="button" :disabled="busy" @click="back">{{ returnToDetails ? text('返回详情', 'Back to details') : text('稍后继续', 'Continue later') }}</button>
        </div>
      </template>
      <template v-if="page === 'detail' && selected">
        <HomeConnectionCard :home="selected" :connection-label="connectionType(selected)" :last-opened="selected.id === lastOpenedId" :last-opened-label="text('上次打开的家庭', 'Last opened')"
          :action-label="actionLabel(selected)" :busy="busy" @open="run(() => open(selected))" />
        <dl class="connection-details">
          <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiHomeOutline" /></svg>{{ text('家庭名称', 'Home name') }}</dt><dd>{{ selected.name }}</dd></div>
          <div><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="selected.kind === 'relay' ? mdiCloudOutline : mdiShareVariantOutline" /></svg>{{ text('连接类型', 'Connection type') }}</dt><dd>{{ connectionType(selected) }}</dd></div>
          <div v-if="selected.baseUrl"><dt><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiLinkVariant" /></svg>{{ text('地址', 'Address') }}</dt><dd>{{ selected.baseUrl }}</dd></div>
        </dl>
        <div class="household-actions">
          <button type="button" class="install-primary" :disabled="busy" @click="edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPencilOutline" /></svg>{{ text('编辑连接', 'Edit connection') }}</button>
          <button v-if="selected.kind === 'relay'" type="button" :disabled="busy" @click="run(() => connector(true))"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiFileCodeOutline" /></svg>{{ text('查看 Connector 配置', 'View Connector configuration') }}</button>
          <button type="button" class="household-danger" :disabled="busy" @click="go('remove')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiDeleteOutline" /></svg>{{ text('移除连接', 'Remove connection') }}</button>
        </div>
      </template>
      <template v-if="page === 'remove' && selected">
        <div class="remove-warning">
          <p><strong>{{ text(`从 PixelMug 移除「${selected.name}」的记录？`, `Remove ${selected.name} from PixelMug?`) }}</strong></p>
          <p>{{ selected.kind === 'lan' ? text('下次添加时需要重新授权。', 'Adding it again will require authorization.') : text('如需停用远程访问，请在 HASS 中停用 Connector。', 'To stop remote access, disable the Connector in Home Assistant.') }}</p>
        </div>
        <div class="household-actions"><button type="button" class="household-danger" :disabled="busy" @click="remove">{{ text('确认移除', 'Confirm removal') }}</button><button type="button" :disabled="busy" @click="go('detail')">{{ text('取消', 'Cancel') }}</button></div>
      </template>
      <p v-if="error" class="household-error" role="alert">{{ localizeError(error, chinese ? 'zh-CN' : 'en-US') }}</p>
      <footer v-if="page === 'entry' && model" class="household-summary">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiServerOutline" /></svg>
        <span>{{ text(`${homes.length} 个家庭可用 · ${localHomeCount} 个局域网 · ${relayHomeCount} 个 Relay`, `${homes.length} ${homes.length === 1 ? 'home' : 'homes'} available · ${localHomeCount} local · ${relayHomeCount} relay`) }}</span>
      </footer>
    </section>
  </main>
</template>
